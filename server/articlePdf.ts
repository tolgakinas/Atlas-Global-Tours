/**
 * A PDF of every journal article, written to dist/pdf/<slug>.pdf at build time
 * (vite.config.ts) and listed on /pdf. New articles get theirs automatically.
 *
 * The PDF repeats its article, so each one names the article as the canonical
 * page in a Link header (buildPdfHtaccess): search engines rank the article,
 * not the copy. The /pdf page itself is indexable and in the sitemap.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import { sanitizeJournalHtml } from '../src/utils/journalPosts.ts';
import { absoluteUrl, CONTACT_EMAIL, CONTACT_PHONE, SITE_NAME } from '../src/seo/siteConfig.ts';

export interface PdfPost {
  slug: string;
  title: string;
  excerpt?: string | null;
  body?: string | null;
  contentFormat?: string | null;
  cover_image?: string | null;
  tags?: string[] | null;
  published_at?: string | null;
  updated_at?: string | null;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT_DIR = path.join(ROOT, 'server', 'fonts');
const FONTS = {
  regular: 'PlusJakartaSans-Regular.ttf',
  bold: 'PlusJakartaSans-Bold.ttf',
  italic: 'PlusJakartaSans-Italic.ttf',
  display: 'PlayfairDisplay-Bold.ttf',
} as const;
type FontName = keyof typeof FONTS;

const PAGE = { width: 595.28, height: 841.89 }; // A4
const MARGIN = 56;
const WIDTH = PAGE.width - MARGIN * 2;
const BOTTOM = PAGE.height - 66;
const COLOR = { ink: '#16243a', text: '#2b3442', muted: '#667085', link: '#0b5c8a', line: '#d9dee6', head: '#eef2f6' };
const BODY = { size: 10.5, leading: 16.5 };

// ---------------------------------------------------------------------------
// HTML -> blocks
// ---------------------------------------------------------------------------

/** A piece of text in one style. "\n" is a line break. */
interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

type Block =
  | { type: 'heading'; level: number; runs: Run[] }
  | { type: 'paragraph'; runs: Run[]; quote: boolean }
  | { type: 'item'; marker: string; depth: number; runs: Run[] }
  | { type: 'image'; src: string; alt: string }
  | { type: 'table'; rows: Array<{ header: boolean; cells: Run[][] }> };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', euro: '€' };

function decode(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, dec, hex, name) =>
    dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (ENTITIES[name.toLowerCase()] ?? all)
  );
}

function attribute(attrs: string, name: string): string {
  const m = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return decode(m?.[1] ?? m?.[2] ?? '');
}

/** Reads the simple HTML our articles use (sanitizeJournalHtml output). */
export function articleBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const lists: Array<{ ordered: boolean; count: number }> = [];
  let runs: Run[] = [];
  let heading = 0;
  let quote = 0;
  let bold = 0;
  let italic = 0;
  let href: string | undefined;
  let marker: string | null = null;
  let table: Extract<Block, { type: 'table' }> | null = null;

  const flush = () => {
    const content = trimRuns(runs);
    runs = [];
    if (!content.length) return;
    if (heading) blocks.push({ type: 'heading', level: heading, runs: content });
    else if (lists.length) {
      blocks.push({ type: 'item', marker: marker ?? '', depth: lists.length, runs: content });
      marker = null;
    } else blocks.push({ type: 'paragraph', runs: content, quote: quote > 0 });
  };

  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+|<)/gi)) {
    if (m[4] !== undefined) {
      const text = decode(m[4].replace(/[ \t\r\n]+/g, ' '));
      if (text) runs.push({ text, bold: bold > 0, italic: italic > 0, href });
      continue;
    }
    const close = m[1] === '/';
    const tag = m[2].toLowerCase();
    const step = close ? -1 : 1;
    if (/^h[1-6]$/.test(tag)) {
      flush();
      heading = close ? 0 : Number(tag[1]);
    } else if (tag === 'strong' || tag === 'b') bold = Math.max(0, bold + step);
    else if (tag === 'em' || tag === 'i') italic = Math.max(0, italic + step);
    else if (tag === 'a') href = close ? undefined : attribute(m[3], 'href') || undefined;
    else if (tag === 'br') runs.push({ text: '\n' });
    else if (tag === 'img') {
      if (!table) flush();
      const src = attribute(m[3], 'src');
      if (src && !table) blocks.push({ type: 'image', src, alt: attribute(m[3], 'alt') });
    } else if (tag === 'ul' || tag === 'ol') {
      flush();
      if (close) lists.pop();
      else lists.push({ ordered: tag === 'ol', count: 0 });
    } else if (tag === 'li') {
      flush();
      const list = lists[lists.length - 1];
      if (!close && list) marker = list.ordered ? `${++list.count}.` : '•';
    } else if (tag === 'blockquote') {
      flush();
      quote = Math.max(0, quote + step);
    } else if (tag === 'table') {
      if (close) {
        if (table?.rows.length) blocks.push(table);
        table = null;
      } else {
        flush();
        table = { type: 'table', rows: [] };
      }
    } else if (table && tag === 'tr') {
      if (!close) table.rows.push({ header: false, cells: [] });
    } else if (table && (tag === 'th' || tag === 'td')) {
      const row = table.rows[table.rows.length - 1];
      if (close && row) {
        row.cells.push(trimRuns(runs));
        if (tag === 'th' && table.rows.length === 1) row.header = true;
      }
      runs = [];
    } else if (table) {
      if (tag !== 'span' && runs.length && /^(p|div)$/.test(tag) && close) runs.push({ text: ' ' });
    } else if (/^(p|div|figure|figcaption|section|hr)$/.test(tag)) flush();
  }
  flush();
  return blocks;
}

function trimRuns(runs: Run[]): Run[] {
  const out = runs.filter((r) => r.text).map((r) => ({ ...r }));
  while (out.length && !out[0].text.trim()) out.shift();
  while (out.length && !out[out.length - 1].text.trim()) out.pop();
  if (out.length) {
    out[0].text = out[0].text.replace(/^[ \n]+/, '');
    out[out.length - 1].text = out[out.length - 1].text.replace(/[ \n]+$/, '');
  }
  return out;
}

function plainBody(body: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
}

// ---------------------------------------------------------------------------
// Text layout
// ---------------------------------------------------------------------------

interface Style {
  size: number;
  leading: number;
  color: string;
  font?: FontName;
}
interface Piece {
  text: string;
  font: FontName;
  width: number;
  href?: string;
}
type Line = Piece[];
type Doc = InstanceType<typeof PDFDocument>;
type Tag = ReturnType<Doc['struct']>;

/**
 * Draws into a structure tag, which is what a screen reader reads. Without a tag the
 * content is marked as decoration (lines, backgrounds, page numbers, repeated headers).
 */
function tagged(doc: Doc, tag: Tag | null, type: string, draw: () => void): void {
  if (tag) {
    const content = doc.markStructureContent(type);
    draw();
    doc.endMarkedContent();
    tag.add(content);
  } else {
    doc.markContent('Artifact', { type: 'Layout' });
    draw();
    doc.endMarkedContent();
  }
}

/** A new tag inside `parent`. */
function child(doc: Doc, parent: Tag, type: string, options: Parameters<Doc['struct']>[1] = {}): Tag {
  const tag = doc.struct(type as Parameters<Doc['struct']>[0], options);
  parent.add(tag);
  return tag;
}

/** Word widths at size 1, shared by all articles: measuring is most of the work and words repeat. */
const widthCache = new Map<string, number>();

function measure(doc: Doc, text: string, font: FontName, size: number): number {
  const key = `${font}\n${text}`;
  let width = widthCache.get(key);
  if (width === undefined) {
    width = doc.font(font).fontSize(100).widthOfString(text) / 100;
    widthCache.set(key, width);
  }
  return width * size;
}

/** Breaks runs into lines no wider than `width`; a word longer than the line is split. */
function layout(doc: Doc, runs: Run[], width: number, style: Style): Line[] {
  const lines: Line[] = [[]];
  let used = 0;
  const newLine = () => {
    lines.push([]);
    used = 0;
  };
  const put = (text: string, font: FontName, w: number, href?: string) => {
    const line = lines[lines.length - 1];
    const last = line[line.length - 1];
    if (last && last.font === font && last.href === href) {
      last.text += text;
      last.width += w;
    } else line.push({ text, font, width: w, href });
    used += w;
  };
  // Words may span runs ("<strong>Fes</strong>,"), so collect a word's parts before placing it.
  type Part = { text: string; font: FontName; href?: string; w: number };
  let word: Part[] = [];
  let space: Part | null = null;
  const placeWord = () => {
    if (!word.length) return;
    const wordWidth = word.reduce((sum, p) => sum + p.w, 0);
    if (used > 0 && used + (space?.w ?? 0) + wordWidth > width) newLine();
    else if (space && used > 0) put(' ', space.font, space.w, space.href);
    for (const part of word) {
      if (used + part.w <= width + 0.01) put(part.text, part.font, part.w, part.href);
      else
        for (const ch of part.text) {
          const w = measure(doc, ch, part.font, style.size);
          if (used > 0 && used + w > width) newLine();
          put(ch, part.font, w, part.href);
        }
    }
    word = [];
    space = null;
  };
  for (const run of runs) {
    const font: FontName = style.font ?? (run.bold ? 'bold' : run.italic ? 'italic' : 'regular');
    for (const token of run.text.split(/( |\n)/)) {
      if (!token) continue;
      if (token === ' ' || token === '\n') {
        placeWord();
        if (token === '\n') {
          newLine();
          space = null;
        } else space = { text: ' ', font, href: run.href, w: measure(doc, ' ', font, style.size) };
      } else word.push({ text: token, font, href: run.href, w: measure(doc, token, font, style.size) });
    }
  }
  placeWord();
  return lines.filter((l, i) => l.length || i < lines.length - 1);
}

/** Draws one line into `tag` (null: decoration). `wraps`: the text goes on, so its last word needs a space after it. */
function drawLine(doc: Doc, line: Line, x: number, y: number, style: Style, tag: Tag | null, wraps = false): void {
  let at = x;
  line.forEach((piece, i) => {
    doc.font(piece.font).fontSize(style.size).fillColor(piece.href ? COLOR.link : style.color);
    const text = wraps && i === line.length - 1 ? `${piece.text} ` : piece.text;
    const url = piece.href?.startsWith('/') ? absoluteUrl(piece.href) : piece.href;
    const link = tag && url && /^(https?:|mailto:|tel:)/i.test(url) ? child(doc, tag, 'Link') : null;
    tagged(doc, link ?? tag, link ? 'Link' : 'Span', () => doc.text(text, at, y, { lineBreak: false }));
    if (link && url) doc.link(at, y, piece.width, style.leading, url, { structParent: link, Contents: new String(piece.text) } as object);
    if (piece.href) {
      tagged(doc, null, '', () =>
        doc.moveTo(at, y + style.size * 1.27).lineTo(at + piece.width, y + style.size * 1.27).lineWidth(0.4).strokeColor(COLOR.link).stroke()
      );
    }
    at += piece.width;
  });
}

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

interface Photo {
  data: Buffer;
  width: number;
  height: number;
}

let sharpMissing = false;

/** One of our own images as a print-size JPEG (PDFs cannot hold WebP), or null. */
async function loadPhoto(src: string | null | undefined): Promise<Photo | null> {
  if (!src || !src.startsWith('/') || sharpMissing) return null;
  const file = path.join(ROOT, 'public', decodeURIComponent(src.split(/[?#]/)[0]));
  if (!file.startsWith(path.join(ROOT, 'public') + path.sep) || !fs.existsSync(file)) {
    console.warn(`[pdf] image not found: ${src}`);
    return null;
  }
  let sharp: typeof import('sharp').default;
  try {
    sharp = (await import('sharp')).default;
  } catch (err) {
    // The text is worth publishing without its photos; a failed build would stop every deploy.
    sharpMissing = true;
    console.warn(`[pdf] sharp is not available, so the PDFs have no photos: ${err instanceof Error ? err.message : err}`);
    return null;
  }
  const { data, info } = await sharp(file)
    .resize({ width: 1000, withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 70, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function longDate(iso?: string | null): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export async function buildArticlePdf(post: PdfPost): Promise<Buffer> {
  const articleUrl = absoluteUrl(`/blog/${post.slug}`);
  const body = (post.body || '').trim();
  const isHtml = post.contentFormat === 'html' || /^<(p|h[1-6]|ul|ol|div|figure|blockquote)\b/i.test(body);
  const blocks = articleBlocks(isHtml ? sanitizeJournalHtml(body) : plainBody(body));
  const cover = await loadPhoto(post.cover_image);
  const photos = new Map<Block, Photo>();
  for (const block of blocks) {
    if (block.type !== 'image') continue;
    const photo = await loadPhoto(block.src);
    if (photo) photos.set(block, photo);
  }

  // Dates come from the article, so an unchanged article gives the same file on every build.
  const created = new Date(post.published_at || post.updated_at || '2026-01-01T00:00:00Z');
  const doc = new PDFDocument({
    size: [PAGE.width, PAGE.height],
    margin: 0,
    bufferPages: true,
    lang: 'en',
    displayTitle: true,
    pdfVersion: '1.7',
    tagged: true,
    info: {
      Title: post.title,
      Author: SITE_NAME,
      Subject: post.excerpt || '',
      Keywords: (post.tags || []).join(', '),
      Creator: SITE_NAME,
      CreationDate: created,
      ModDate: new Date(post.updated_at || created),
    },
  });
  const done = new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = [];
    doc.on('data', (part: Buffer) => parts.push(part));
    doc.on('end', () => resolve(Buffer.concat(parts)));
    doc.on('error', reject);
  });
  for (const [name, file] of Object.entries(FONTS)) doc.registerFont(name, path.join(FONT_DIR, file));

  // Tags for screen readers: the article's headings, paragraphs, lists, tables and photos.
  const root = doc.struct('Document');
  doc.addStructure(root);

  let y = MARGIN;
  const newPage = () => {
    doc.addPage();
    y = MARGIN;
  };
  const room = (height: number) => {
    if (y + height > BOTTOM && y > MARGIN) newPage();
  };
  const text = (runs: Run[], style: Style, tag: Tag | null, x = MARGIN, width = WIDTH) => {
    const lines = layout(doc, runs, width, style);
    lines.forEach((line, i) => {
      // Keep at least two lines together at the top and the foot of a page.
      const together = (i === 0 && lines.length > 1) || i === lines.length - 2 ? 2 : 1;
      room(style.leading * together);
      drawLine(doc, line, x, y, style, tag, i < lines.length - 1);
      y += style.leading;
    });
  };
  const photo = (p: Photo, alt: string, showAlt: boolean) => {
    const scale = Math.min(WIDTH / p.width, 300 / p.height);
    const w = p.width * scale;
    const h = p.height * scale;
    if (y > MARGIN) y += 4;
    room(h + 26);
    const x = MARGIN + (WIDTH - w) / 2;
    const figure = child(doc, root, 'Figure', { alt: alt || post.title, bbox: [x, y, x + w, y + h], placement: 'Block' } as object);
    tagged(doc, figure, 'Figure', () => doc.image(p.data, x, y, { width: w, height: h }));
    y += h + 6;
    // The description printed under a photo is already its alt text, so it is not read out twice.
    if (showAlt && alt) text([{ text: alt, italic: true }], { size: 8.5, leading: 12, color: COLOR.muted }, null);
    y += 10;
  };

  // Title block
  tagged(doc, child(doc, root, 'P'), 'P', () =>
    doc.font('bold').fontSize(8.5).fillColor(COLOR.muted).text(`${SITE_NAME.toUpperCase()}  ·  TRAVEL JOURNAL`, MARGIN, y, { lineBreak: false })
  );
  y += 22;
  text([{ text: post.title }], { size: 24, leading: 31, color: COLOR.ink, font: 'display' }, child(doc, root, 'H1'));
  y += 6;
  const published = longDate(post.published_at);
  const updated = longDate(post.updated_at);
  const dates = [published && `Published ${published}`, updated && updated !== published && `Updated ${updated}`].filter(Boolean).join('  ·  ');
  if (dates) text([{ text: dates }], { size: 9, leading: 14, color: COLOR.muted }, child(doc, root, 'P'));
  text(
    [{ text: 'Read online: ' }, { text: articleUrl.replace(/^https:\/\//, ''), href: articleUrl }],
    { size: 10, leading: 16, color: COLOR.text },
    child(doc, root, 'P')
  );
  y += 10;
  if (cover) photo(cover, post.title, false);
  if (post.excerpt) {
    text([{ text: post.excerpt, italic: true }], { size: 11.5, leading: 18, color: COLOR.muted }, child(doc, root, 'P'));
    y += 10;
  }

  const drawTable = (block: Extract<Block, { type: 'table' }>) => {
    const columns = Math.max(...block.rows.map((r) => r.cells.length));
    const style: Style = { size: 9, leading: 13, color: COLOR.text };
    const pad = 6;
    const rows = block.rows.map((r) => ({
      header: r.header,
      cells: Array.from({ length: columns }, (_, i) => (r.cells[i] || []).map((run) => (r.header ? { ...run, bold: true } : run))),
    }));
    // Column widths follow the content: never under the longest word, wider for longer text.
    const wordWidth = (runs: Run[]) =>
      Math.max(0, ...runs.flatMap((r) => r.text.split(/[ \n]/).map((w) => measure(doc, w, r.bold ? 'bold' : 'regular', style.size))));
    const fullWidth = (runs: Run[]) =>
      runs.reduce((sum, r) => sum + r.text.split(/( )/).reduce((w, t) => w + (t ? measure(doc, t, r.bold ? 'bold' : 'regular', style.size) : 0), 0), 0);
    const min = Array.from({ length: columns }, (_, i) => Math.max(...rows.map((r) => wordWidth(r.cells[i]))) + pad * 2 + 2);
    const want = Array.from({ length: columns }, (_, i) => Math.max(min[i], ...rows.map((r) => Math.min(fullWidth(r.cells[i]) + pad * 2 + 2, 260))));
    const minSum = min.reduce((a, b) => a + b, 0);
    const wantSum = want.reduce((a, b) => a + b, 0);
    const widths =
      minSum >= WIDTH
        ? min.map((w) => (w / minSum) * WIDTH)
        : wantSum <= WIDTH
          ? want.map((w) => (w / wantSum) * WIDTH)
          : min.map((w, i) => w + ((want[i] - w) / (wantSum - minSum)) * (WIDTH - minSum));
    const laid = rows.map((r) => {
      const cells = r.cells.map((c, i) => layout(doc, c, widths[i] - pad * 2, style));
      return { header: r.header, cells, height: Math.max(1, ...cells.map((c) => c.length)) * style.leading + pad * 2 };
    });
    const tableTag = child(doc, root, 'Table');
    // A blank top-left cell means the first column names the rows.
    const rowHeaders = laid[0]?.header && !laid[0].cells[0].length;
    const drawRow = (row: (typeof laid)[number], repeated = false) => {
      const rowTag = repeated ? null : child(doc, tableTag, 'TR');
      if (row.header) tagged(doc, null, '', () => doc.rect(MARGIN, y, WIDTH, row.height).fill(COLOR.head));
      let x = MARGIN;
      row.cells.forEach((lines, i) => {
        const scope = row.header ? (lines.length ? 'Column' : null) : i === 0 && rowHeaders ? 'Row' : null;
        const cell = rowTag && (scope ? child(doc, rowTag, 'TH', { scope } as object) : child(doc, rowTag, 'TD'));
        lines.forEach((line, n) =>
          drawLine(doc, line, x + pad, y + pad + n * style.leading, row.header ? { ...style, color: COLOR.ink } : style, cell, n < lines.length - 1)
        );
        x += widths[i];
      });
      y += row.height;
      tagged(doc, null, '', () => doc.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).lineWidth(0.6).strokeColor(COLOR.line).stroke());
    };
    const head = laid[0]?.header ? laid[0] : null;
    room((head?.height ?? 0) + (laid[head ? 1 : 0]?.height ?? 0));
    laid.forEach((row, i) => {
      if (y + row.height > BOTTOM && y > MARGIN) {
        newPage();
        if (head && i > 0) drawRow(head, true);
      }
      drawRow(row);
    });
    y += 14;
  };

  /** The open lists, outermost first, each with the tag that holds its latest item's text. */
  let lists: Array<{ tag: Tag; body: Tag; ordered: boolean }> = [];
  /** The tag for a list item's text: opens, continues or closes lists as its depth and marker ask. */
  const itemBody = (block: Extract<Block, { type: 'item' }>): { list: Tag; item: Tag | null; body: Tag } => {
    const ordered = /\d/.test(block.marker);
    lists = lists.slice(0, block.depth);
    const last = lists[block.depth - 1];
    const starts = last && block.marker && (last.ordered !== ordered || block.marker === '1.');
    const list = starts ? undefined : last;
    if (starts) lists.pop();
    if (list && !block.marker) return { list: list.tag, item: null, body: list.body };
    const tag = list?.tag ?? child(doc, lists[lists.length - 1]?.body ?? root, 'L');
    const item = child(doc, tag, 'LI');
    return { list: tag, item, body: item };
  };

  blocks.forEach((block, index) => {
    if (block.type !== 'item') lists = [];
    if (block.type === 'heading') {
      const big = block.level <= 2;
      const style: Style = big ? { size: 16, leading: 22, color: COLOR.ink, font: 'display' } : { size: 12, leading: 17, color: COLOR.ink, font: 'bold' };
      const lines = layout(doc, block.runs, WIDTH, style).length;
      if (y > MARGIN) y += big ? 12 : 6;
      // A heading never ends a page on its own.
      room(lines * style.leading + BODY.leading * 3);
      if (big) doc.outline.addItem(block.runs.map((r) => r.text).join('').trim());
      text(block.runs, style, child(doc, root, `H${Math.max(2, block.level)}`));
      y += big ? 6 : 3;
    } else if (block.type === 'paragraph') {
      if (block.quote) text(block.runs.map((r) => ({ ...r, italic: true })), { ...BODY, color: COLOR.muted }, child(doc, child(doc, root, 'BlockQuote'), 'P'), MARGIN + 16, WIDTH - 16);
      else text(block.runs, { ...BODY, color: COLOR.text }, child(doc, root, 'P'));
      y += 8;
    } else if (block.type === 'item') {
      const x = MARGIN + 18 * block.depth;
      const open = itemBody(block);
      let body = open.body;
      if (open.item) {
        const lines = layout(doc, block.runs, MARGIN + WIDTH - x, { ...BODY, color: COLOR.text }).length;
        room(BODY.leading * Math.min(lines, 2));
        if (block.marker)
          tagged(doc, child(doc, open.item, 'Lbl'), 'Lbl', () =>
            doc.font('regular').fontSize(BODY.size).fillColor(COLOR.link).text(block.marker, x - 14, y, { lineBreak: false })
          );
        body = child(doc, open.item, 'LBody');
        lists.length = Math.min(lists.length, block.depth - 1);
        lists.push({ tag: open.list, body, ordered: /\d/.test(block.marker) });
      }
      text(block.runs, { ...BODY, color: COLOR.text }, body, x, MARGIN + WIDTH - x);
      y += blocks[index + 1]?.type === 'item' ? 4 : 10;
    } else if (block.type === 'image') {
      const p = photos.get(block);
      // Many photos have their own caption: a paragraph in italics right after them.
      const next = blocks[index + 1];
      const captioned = next?.type === 'paragraph' && next.runs.every((r) => r.italic || !r.text.trim());
      if (p) photo(p, block.alt, !captioned);
    } else drawTable(block);
  });

  // Closing box: where the article lives and how to reach us.
  const boxStyle: Style = { size: 9.5, leading: 15, color: COLOR.text };
  const box: Run[][] = [
    [{ text: 'Read the latest version online: ' }, { text: articleUrl.replace(/^https:\/\//, ''), href: articleUrl }],
    [{ text: 'More guides in PDF: ' }, { text: absoluteUrl('/pdf').replace(/^https:\/\//, ''), href: absoluteUrl('/pdf') }],
    [{ text: 'Ask us about a trip: ' }, { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` }, { text: `  ·  ${CONTACT_PHONE}` }],
  ];
  // Near the foot of the last page it keeps only the lines that fit (none, if need be), rather than
  // starting a page of its own; the line above the title links to the article too.
  y += 14;
  const boxHeight = (lines: number) => lines * boxStyle.leading + 23;
  const boxBottom = PAGE.height - 54;
  while (box.length && y + boxHeight(box.length) > boxBottom) box.pop();
  if (box.length) tagged(doc, null, '', () => doc.rect(MARGIN, y, WIDTH, boxHeight(box.length)).fill(COLOR.head));
  box.forEach((runs, i) => drawLine(doc, layout(doc, runs, 10_000, boxStyle)[0], MARGIN + 12, y + 11 + i * boxStyle.leading, boxStyle, child(doc, root, 'P')));

  // Page footers, once the page count is known.
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.markContent('Artifact', { type: 'Pagination' });
    doc.moveTo(MARGIN, PAGE.height - 48).lineTo(MARGIN + WIDTH, PAGE.height - 48).lineWidth(0.6).strokeColor(COLOR.line).stroke();
    doc.font('regular').fontSize(8).fillColor(COLOR.muted);
    doc.text('atlasglobaltours.com', MARGIN, PAGE.height - 40, { lineBreak: false });
    const label = `Page ${i + 1} of ${range.count}`;
    doc.text(label, MARGIN + WIDTH - doc.widthOfString(label), PAGE.height - 40, { lineBreak: false });
    doc.endMarkedContent();
  }
  doc.end();
  return done;
}

/** Writes every article's PDF; returns the number of files and their total size. */
export async function writeArticlePdfs(posts: PdfPost[], outDir: string): Promise<{ files: number; bytes: number }> {
  const dir = path.join(outDir, 'pdf');
  fs.mkdirSync(dir, { recursive: true });
  let bytes = 0;
  const queue = [...posts];
  // A few at a time: photo work runs beside the main thread, so the wait for it is shared.
  const worker = async () => {
    for (let post = queue.shift(); post; post = queue.shift()) {
      try {
        const pdf = await buildArticlePdf(post);
        fs.writeFileSync(path.join(dir, `${post.slug}.pdf`), pdf);
        bytes += pdf.length;
      } catch (err) {
        throw new Error(`[pdf] ${post.slug}: ${err instanceof Error ? err.message : err}`, { cause: err });
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return { files: posts.length, bytes };
}

/**
 * Rules for the site's root .htaccess: each PDF names its article as the canonical
 * page, so the two do not compete in search.
 *
 * They must not go in a dist/pdf/.htaccess: a folder with its own .htaccess loses the
 * root's "DirectorySlash Off" on the live LiteSpeed server, and the /pdf page then
 * redirects to /pdf/ and back without end. LiteSpeed also keeps backslash-escaped
 * quotes in header values, so rel is unquoted.
 */
export function buildPdfHtaccess(posts: Array<{ slug: string }>): string {
  return [
    '',
    '# Article PDFs (server/articlePdf.ts).',
    '<IfModule mod_headers.c>',
    '  <FilesMatch "\\.pdf$">\n    Header set Cache-Control "public, max-age=3600"\n  </FilesMatch>',
    ...posts.map((p) => `  <Files "${p.slug}.pdf">\n    Header set Link "<${absoluteUrl(`/blog/${p.slug}`)}>; rel=canonical"\n  </Files>`),
    '</IfModule>',
    '',
  ].join('\n');
}
