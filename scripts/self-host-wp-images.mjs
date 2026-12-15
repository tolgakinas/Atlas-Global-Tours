#!/usr/bin/env node
/**
 * Self-host the WordPress images the app still loads from
 * https://atlasglobaltours.com/wp-content/uploads/... (also www. and the
 * oldsite. subdomain the WordPress install moved to)
 *
 * 1. Scans src/ for those URLs.
 * 2. Copies or downloads each file and saves it as compressed WebP at
 *    public/images/wp/<YYYY>/<MM>/<name>.webp (max width 2000px, quality 78;
 *    --keep-format saves the original bytes instead).
 *    Sources, tried in this order:
 *      --from-dir <path>   a local copy of wp-content/uploads (from a WP backup)
 *      the original URL    (works while the old WordPress host is up)
 *      the Wayback Machine (https://web.archive.org/web/2024id_/<url>)
 * 3. Rewrites each URL in src/ to /images/wp/<YYYY>/<MM>/<name>.webp, but only for
 *    files that now exist locally. URLs it couldn't fetch are left as they are.
 *
 * Usage:
 *   node scripts/self-host-wp-images.mjs [--from-dir ./backup/wp-content/uploads]
 *                                        [--no-network] [--no-archive] [--dry-run]
 *                                        [--quality 78] [--max-width 2000] [--keep-format]
 *
 * Safe to re-run: files already present are skipped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'src');
const OUT_DIR = path.join(ROOT, 'public', 'images', 'wp');
const PUBLIC_PREFIX = '/images/wp/';
const URL_RE = /https?:\/\/(?:(?:www|oldsite)\.)?atlasglobaltours\.com\/wp-content\/uploads\/([^"'\s)`<>\\]+)/g;
const SCAN_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.css', '.html', '.md']);
const MEDIA_EXT = /\.(jpe?g|png|webp|gif|avif|svg|mp4|webm)$/i;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const fromDirIdx = args.indexOf('--from-dir');
const FROM_DIR = fromDirIdx >= 0 ? path.resolve(args[fromDirIdx + 1] ?? '') : null;
const DRY_RUN = flag('--dry-run');
const USE_NETWORK = !flag('--no-network');
const USE_ARCHIVE = USE_NETWORK && !flag('--no-archive');
const KEEP_FORMAT = flag('--keep-format');
const numArg = (name, fallback) => {
  const i = args.indexOf(name);
  const n = i >= 0 ? Number(args[i + 1]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
};
const QUALITY = Math.min(100, numArg('--quality', 78));
const MAX_WIDTH = numArg('--max-width', 2000);
// Formats sharp re-encodes to WebP; anything else (svg, gif, video) is stored as-is.
const CONVERTIBLE = /\.(jpe?g|png|webp|avif)$/i;

/** Where a source file is stored locally (relative to OUT_DIR). */
function storedRelPath(rel) {
  return !KEEP_FORMAT && CONVERTIBLE.test(rel) ? rel.replace(CONVERTIBLE, '.webp') : rel;
}

/** Re-encode to WebP: honour EXIF rotation, cap the width, strip metadata. */
async function toWebp(buf) {
  return sharp(buf, { failOn: 'error' })
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 5 })
    .toBuffer();
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SCAN_EXT.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

/** "2022/03/a%20b.jpg?x=1" → "2022/03/a b.jpg"; rejects anything that escapes the uploads dir. */
function toRelPath(uploadPath) {
  const clean = decodeURIComponent(uploadPath.split(/[?#]/)[0]);
  const normalized = path.posix.normalize(clean);
  if (normalized.startsWith('..') || path.posix.isAbsolute(normalized) || !MEDIA_EXT.test(normalized)) return null;
  return normalized;
}

async function fetchMedia(url) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(30_000),
    headers: { 'User-Agent': 'atlas-image-migration/1.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!/^(image|video)\//.test(type)) throw new Error(`not an image (${type || 'no content-type'})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) throw new Error('empty body');
  return buf;
}

async function obtain(url, rel) {
  if (FROM_DIR) {
    const local = path.join(FROM_DIR, rel);
    if (fs.existsSync(local)) return { buf: fs.readFileSync(local), source: 'backup' };
  }
  const errors = [];
  if (USE_NETWORK) {
    try {
      return { buf: await fetchMedia(url), source: 'origin' };
    } catch (err) {
      errors.push(`origin: ${err.message}`);
    }
  }
  if (USE_ARCHIVE) {
    // Files on oldsite. were served from the main domain before the move, so the
    // Wayback Machine may only have them under that address: try both.
    const httpsUrl = url.replace(/^http:/, 'https:');
    const candidates = [...new Set([httpsUrl, httpsUrl.replace('://oldsite.', '://')])];
    archive: for (const candidate of candidates) {
      // id_ asks the Wayback Machine for the original bytes, without its toolbar/rewrites.
      const archived = `https://web.archive.org/web/2024id_/${candidate}`;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          return { buf: await fetchMedia(archived), source: 'archive' };
        } catch (err) {
          if (attempt === 2) {
            errors.push(`archive ${candidate}: ${err.message}`);
            continue archive;
          }
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
      }
    }
  }
  throw new Error(errors.join('; ') || 'no source enabled');
}

async function pool(items, limit, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    })
  );
}

async function main() {
  const files = walk(SRC_DIR);
  const urls = new Map(); // full URL → relative path
  for (const file of files) {
    for (const m of fs.readFileSync(file, 'utf8').matchAll(URL_RE)) {
      const rel = toRelPath(m[1]);
      if (rel) urls.set(m[0], rel);
    }
  }
  console.log(`Found ${urls.size} unique wp-content URLs in src/.`);

  const available = new Set();
  const failed = [];
  const counts = { existing: 0, backup: 0, origin: 0, archive: 0 };
  let bytesIn = 0;
  let bytesOut = 0;

  await pool([...urls], 6, async ([url, rel]) => {
    const dest = path.join(OUT_DIR, storedRelPath(rel));
    if (fs.existsSync(dest)) {
      counts.existing++;
      available.add(url);
      return;
    }
    try {
      const { buf, source } = await obtain(url, rel);
      let out = buf;
      if (dest.endsWith('.webp')) {
        const webp = await toWebp(buf);
        // An already-small WebP can grow when re-encoded; keep the smaller one.
        out = rel.toLowerCase().endsWith('.webp') && buf.length <= webp.length ? buf : webp;
      }
      bytesIn += buf.length;
      bytesOut += out.length;
      counts[source]++;
      if (!DRY_RUN) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, out);
      }
      available.add(url);
    } catch (err) {
      failed.push(`${url}  (${err.message})`);
    }
  });

  let rewritten = 0;
  for (const file of files) {
    const before = fs.readFileSync(file, 'utf8');
    const after = before.replace(URL_RE, (full) =>
      available.has(full) ? PUBLIC_PREFIX + storedRelPath(urls.get(full)).split('/').map(encodeURIComponent).join('/') : full
    );
    if (after !== before) {
      rewritten++;
      if (!DRY_RUN) fs.writeFileSync(file, after);
    }
  }

  console.log(
    `Local: ${available.size}/${urls.size} (already present ${counts.existing}, backup ${counts.backup}, ` +
      `origin ${counts.origin}, archive ${counts.archive}). Rewrote ${rewritten} file(s)${DRY_RUN ? ' [dry run]' : ''}.`
  );
  if (bytesIn > 0) {
    const mb = (n) => (n / 1048576).toFixed(1);
    const saved = Math.round((1 - bytesOut / bytesIn) * 100);
    console.log(`New images: ${mb(bytesIn)} MB in, ${mb(bytesOut)} MB stored (${saved}% smaller).`);
  }
  if (failed.length) {
    const report = path.join(ROOT, 'scripts', 'wp-images-missing.txt');
    if (!DRY_RUN) fs.writeFileSync(report, failed.join('\n') + '\n');
    console.log(`${failed.length} still missing${DRY_RUN ? '' : `, listed in ${path.relative(ROOT, report)}`}.`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
