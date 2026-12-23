#!/usr/bin/env node
/**
 * Convert the JPEG/PNG images in public/countries and public/logos to WebP,
 * rewrite their references in src/ and index.html, and delete the originals.
 *
 * - Photos (JPEG): lossy WebP, quality 78, max width 2000px, EXIF rotation applied.
 * - PNG (logos, transparency): both lossless and lossy WebP (quality 90, full
 *   alpha) are tried, and the smaller one is kept.
 * - A file is only converted when the WebP is at least 10% smaller.
 *
 * The server answers old /countries/x.jpg-style URLs with x.webp, so any URL
 * stored in the database keeps working (see webpFallback in server.ts).
 *
 * Usage: node scripts/compress-public-images.mjs [--dry-run] [--keep-originals] [dir ...]
 *   dirs default to: countries logos   (relative to public/)
 * Not touched: public/atlas-logo.png (schema.org logo) and the favicons, where PNG is safest.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const KEEP_ORIGINALS = args.includes('--keep-originals');
const dirs = args.filter((a) => !a.startsWith('--'));
const TARGET_DIRS = dirs.length ? dirs : ['countries', 'logos'];
const REF_FILES_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.css', '.html']);

function walk(dir, filter, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, filter, out);
    else if (filter(full)) out.push(full);
  }
  return out;
}

async function encode(file) {
  const input = fs.readFileSync(file);
  if (/\.png$/i.test(file)) {
    const [lossless, lossy] = await Promise.all([
      sharp(input).webp({ lossless: true, effort: 6 }).toBuffer(),
      sharp(input).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer(),
    ]);
    return { input, output: lossless.length <= lossy.length ? lossless : lossy };
  }
  const output = await sharp(input)
    .rotate()
    .resize({ width: 2000, withoutEnlargement: true })
    .webp({ quality: 78, effort: 6 })
    .toBuffer();
  return { input, output };
}

async function main() {
  const images = TARGET_DIRS.flatMap((d) =>
    walk(path.join(PUBLIC_DIR, d), (f) => /\.(jpe?g|png)$/i.test(f))
  );
  const renames = new Map(); // "/countries/x.jpg" → "/countries/x.webp"
  let before = 0;
  let after = 0;

  for (const file of images) {
    const { input, output } = await encode(file);
    const webpPath = file.replace(/\.(jpe?g|png)$/i, '.webp');
    const urlOld = '/' + path.relative(PUBLIC_DIR, file).split(path.sep).join('/');
    const urlNew = urlOld.replace(/\.(jpe?g|png)$/i, '.webp');
    if (fs.existsSync(webpPath) || output.length > input.length * 0.9) {
      console.log(`skip  ${urlOld} (${fs.existsSync(webpPath) ? 'webp exists' : 'not worth it'})`);
      continue;
    }
    before += input.length;
    after += output.length;
    renames.set(urlOld, urlNew);
    console.log(`webp  ${urlOld}  ${(input.length / 1024).toFixed(0)} KB → ${(output.length / 1024).toFixed(0)} KB`);
    if (!DRY_RUN) {
      fs.writeFileSync(webpPath, output);
      if (!KEEP_ORIGINALS) fs.unlinkSync(file);
    }
  }

  // Rewrite references: exact "/dir/file.ext" paths only.
  const refFiles = [
    ...walk(path.join(ROOT, 'src'), (f) => REF_FILES_EXT.has(path.extname(f))),
    path.join(ROOT, 'index.html'),
  ];
  let touched = 0;
  for (const file of refFiles) {
    const original = fs.readFileSync(file, 'utf8');
    let text = original;
    for (const [from, to] of renames) text = text.split(from).join(to);
    if (text !== original) {
      touched++;
      if (!DRY_RUN) fs.writeFileSync(file, text);
    }
  }

  const mb = (n) => (n / 1048576).toFixed(2);
  console.log(
    `\n${renames.size} image(s): ${mb(before)} MB → ${mb(after)} MB` +
      (before ? ` (${Math.round((1 - after / before) * 100)}% smaller)` : '') +
      `; references updated in ${touched} file(s)${DRY_RUN ? ' [dry run]' : ''}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
