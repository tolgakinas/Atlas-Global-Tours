/** Address of an article's PDF, written at build time by server/articlePdf.ts. */
export function articlePdfPath(slug: string): string {
  return `/pdf/${slug}.pdf`;
}

interface DatedPost {
  published_at?: string | null;
  updated_at?: string | null;
}

/** Order of the /pdf list: last updated day first, then the newest article. */
export function byPdfUpdate(a: DatedPost, b: DatedPost): number {
  const day = (p: DatedPost) => (p.updated_at || p.published_at || '').slice(0, 10);
  return day(b).localeCompare(day(a)) || (b.published_at || '').localeCompare(a.published_at || '');
}
