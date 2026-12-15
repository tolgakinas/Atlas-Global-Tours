/**
 * Pixel size of the site's own images (files under public/), read from the
 * file header so pages can give every <img> a width and height and the
 * browser can reserve the space before the photo loads (no layout shift).
 *
 * Supports WebP (VP8, VP8L, VP8X), PNG and JPEG. Anything else, a missing
 * file or a remote URL gives null and the caller leaves the image as it was.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

export interface ImageSize {
  width: number;
  height: number;
}

/** Width and height from an image file's bytes, or null for an unknown format. */
export function imageSizeFromBuffer(buf: Buffer): ImageSize | null {
  // WebP: RIFF....WEBP
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') {
      // Lossy: 14-bit sizes after the 3-byte frame tag and 3-byte start code.
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === 'VP8L') {
      // Lossless: 14-bit width-1 and height-1 packed after the 0x2f signature byte.
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') {
      // Extended: 24-bit canvas width-1 and height-1.
      return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
    return null;
  }
  // PNG: IHDR is always the first chunk.
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG: walk the segments to the first start-of-frame marker.
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1];
      const length = buf.readUInt16BE(i + 2);
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      i += 2 + length;
    }
  }
  return null;
}

const cache = new Map<string, ImageSize | null>();

/**
 * Size of a site-relative image such as "/journal/cover.webp", read from
 * public/. Null for remote URLs, paths outside public/ and unreadable files.
 */
export function localImageSize(src: string | null | undefined): ImageSize | null {
  if (!src || !src.startsWith('/') || src.startsWith('//')) return null;
  const rel = decodeURIComponent(src.split(/[?#]/)[0]);
  if (cache.has(rel)) return cache.get(rel)!;
  const file = path.resolve(PUBLIC_DIR, `.${rel}`);
  let size: ImageSize | null = null;
  if (file.startsWith(PUBLIC_DIR + path.sep)) {
    try {
      const fd = fs.openSync(file, 'r');
      try {
        const head = Buffer.alloc(64 * 1024);
        const n = fs.readSync(fd, head, 0, head.length, 0);
        size = imageSizeFromBuffer(head.subarray(0, n));
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      size = null;
    }
  }
  cache.set(rel, size);
  return size;
}

/**
 * Give every <img> in an article body whose file is in public/ its real
 * width and height, plus lazy loading. Images that already carry a width
 * and height, and remote images, are left unchanged.
 */
export function addImageDimensions(html: string): string {
  return html.replace(/<img\b([^>]*?)(\s*\/?)>/gi, (tag, attrs: string, close: string) => {
    if (/\swidth\s*=/i.test(attrs) && /\sheight\s*=/i.test(attrs)) return tag;
    const src = attrs.match(/\ssrc\s*=\s*"([^"]*)"/i)?.[1];
    const size = localImageSize(src);
    if (!size) return tag;
    let out = attrs.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    out += ` width="${size.width}" height="${size.height}"`;
    if (!/\sloading\s*=/i.test(out)) out += ' loading="lazy"';
    if (!/\sdecoding\s*=/i.test(out)) out += ' decoding="async"';
    return `<img${out}${close}>`;
  });
}
