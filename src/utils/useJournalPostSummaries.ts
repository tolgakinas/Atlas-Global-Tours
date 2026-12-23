import { useEffect, useState } from 'react';
import { POSTS_DATA } from '../data/postsData';
import { estimateReadingTimeMinutes, type JournalPostSummary } from './journalPosts';
import { fetchJournalPosts } from './journalData';

const LOCAL: JournalPostSummary[] = POSTS_DATA.map((p) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  cover_image: p.cover_image,
  tags: p.tags,
  status: p.status,
  published_at: p.published_at,
  source: 'local',
  readingTimeMinutes: p.readingTimeMinutes ?? estimateReadingTimeMinutes(p.body),
}));

/** The published journal post list: the bundled posts at first, then the full list once it loads. */
export function useJournalPostSummaries(): JournalPostSummary[] {
  const [posts, setPosts] = useState<JournalPostSummary[]>(LOCAL);
  useEffect(() => {
    let cancelled = false;
    fetchJournalPosts<{ posts?: JournalPostSummary[] }>().then((data) => {
      if (!cancelled && data && Array.isArray(data.posts) && data.posts.length > 0) setPosts(data.posts);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return posts;
}
