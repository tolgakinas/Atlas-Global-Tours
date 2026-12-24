/** Address of an article's PDF, written at build time by server/articlePdf.ts. */
export function articlePdfPath(slug: string): string {
  return `/pdf/${slug}.pdf`;
}
