import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  Check,
  Code,
  Eraser,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Heading2,
  Heading3,
  Heading4,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Save,
  Search,
  Sparkles,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { apiFetchJson } from '../utils/apiClient';
import {
  estimateReadingTimeMinutes,
  isSafeHttpUrl,
  isSafeImageUrl,
  isSafeInternalPath,
  plainTextToArticleHtml,
  sanitizeJournalHtml,
  slugifyTitle,
  stripHtmlTags,
  type JournalPost,
  type JournalPostSummary,
} from '../utils/journalPosts';
import { SafeArticleContent } from './SafeArticleContent';

interface MediaAssetOption {
  id: string;
  title: string;
  category: string;
  storageUrl: string;
  altText?: string | null;
}

export interface BlogPostEditorModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialPost?: JournalPost | null;
  postIdOrSlug?: string | null;
  onClose: () => void;
  onSaved: (post: JournalPost) => void;
}

const CORE_INTERNAL_ROUTES: Array<{ label: string; path: string; group: string }> = [
  { label: 'Home Page', path: '/', group: 'Site Pages' },
  { label: 'All Guided Tours', path: '/tours', group: 'Site Pages' },
  { label: 'Worldwide Destinations', path: '/destinations', group: 'Site Pages' },
  { label: 'Travel Journal / Blog', path: '/blog', group: 'Site Pages' },
  { label: 'Travel Advisor B2B Portal', path: '/advisor', group: 'Site Pages' },
  { label: 'Contact & Custom Trip Inquiry', path: '/contact', group: 'Site Pages' },
  { label: 'Booking & Cancellation Policies', path: '/policies', group: 'Site Pages' },
  { label: 'Traveler Portal Sign In', path: '/login', group: 'Site Pages' },
];

const SAFE_EDITOR_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'blockquote',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'mark',
  'code',
  'pre',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'div',
  'span',
]);

function cloneSafeDomNode(node: ChildNode, targetDoc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return targetDoc.createTextNode(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (
    tag === 'script' ||
    tag === 'style' ||
    tag === 'iframe' ||
    tag === 'object' ||
    tag === 'embed' ||
    tag === 'svg' ||
    tag === 'form' ||
    tag === 'noscript'
  ) {
    return null;
  }

  if (!SAFE_EDITOR_TAGS.has(tag)) {
    const frag = targetDoc.createDocumentFragment();
    Array.from(el.childNodes).forEach((child) => {
      const cloned = cloneSafeDomNode(child, targetDoc);
      if (cloned) frag.appendChild(cloned);
    });
    return frag;
  }

  const out = targetDoc.createElement(tag);
  if (tag === 'a') {
    const href = (el.getAttribute('href') || '').trim();
    if (isSafeInternalPath(href) || isSafeHttpUrl(href)) {
      out.setAttribute('href', href);
      if (isSafeHttpUrl(href)) {
        out.setAttribute('target', '_blank');
        out.setAttribute('rel', 'noopener noreferrer');
      }
    }
  } else if (tag === 'img') {
    const src = (el.getAttribute('src') || '').trim();
    if (!isSafeImageUrl(src)) {
      return null;
    }
    out.setAttribute('src', src);
    const alt = (el.getAttribute('alt') || '').trim();
    if (alt) out.setAttribute('alt', alt);
  }

  Array.from(el.childNodes).forEach((child) => {
    const cloned = cloneSafeDomNode(child, targetDoc);
    if (cloned) out.appendChild(cloned);
  });
  return out;
}

function hydrateEditorSafely(container: HTMLDivElement, rawHtml: string): void {
  const safeHtml = sanitizeJournalHtml(plainTextToArticleHtml(rawHtml));
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(safeHtml, 'text/html');
  container.replaceChildren();
  Array.from(parsedDoc.body.childNodes).forEach((node) => {
    const cloned = cloneSafeDomNode(node, document);
    if (cloned) container.appendChild(cloned);
  });
  if (!container.childNodes.length) {
    const p = document.createElement('p');
    p.appendChild(document.createElement('br'));
    container.appendChild(p);
  }
}

function findAncestorAnchor(node: Node | null, root: HTMLElement | null): HTMLAnchorElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE && (current as HTMLElement).tagName === 'A') {
      return current as HTMLAnchorElement;
    }
    current = current.parentNode;
  }
  return null;
}

async function compressUploadImage(file: File): Promise<string> {
  if (file.size <= 900 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected image.'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1800;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Image processing canvas unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/webp', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to process selected image.'));
    };
    img.src = objectUrl;
  });
}

export const BlogPostEditorModal: React.FC<BlogPostEditorModalProps> = ({
  isOpen,
  mode,
  initialPost,
  postIdOrSlug,
  onClose,
  onSaved,
}) => {
  const { tours } = useTours();

  const [loadingPost, setLoadingPost] = useState(false);
  const [activePostId, setActivePostId] = useState<string | null>(initialPost?.id || null);
  const [postSource, setPostSource] = useState<JournalPost['source']>(initialPost?.source || 'local');

  // Form fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [bodyHtml, setBodyHtml] = useState('<p></p>');
  const [coverImage, setCoverImage] = useState('');
  const [category, setCategory] = useState('Travel Journal');
  const [tagsInput, setTagsInput] = useState('culture, planning');
  const [authorName, setAuthorName] = useState('Atlas Global Tours Editorial');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [publishedDate, setPublishedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [metaDescription, setMetaDescription] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');

  // UI view state
  const [editorView, setEditorView] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingTarget, setUploadingTarget] = useState<'cover' | 'inline' | null>(null);

  // Link insertion popover state
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkType, setLinkType] = useState<'internal' | 'external'>('internal');
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkSearch, setLinkSearch] = useState('');
  const [editingAnchor, setEditingAnchor] = useState<HTMLAnchorElement | null>(null);

  // Inline image popover & Media library state
  const [imagePopoverOpen, setImagePopoverOpen] = useState(false);
  const [imageTarget, setImageTarget] = useState<'inline' | 'cover'>('inline');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageAltInput, setImageAltInput] = useState('');
  const [imageCaptionInput, setImageCaptionInput] = useState('');
  const [mediaAssets, setMediaAssets] = useState<MediaAssetOption[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [journalPostsList, setJournalPostsList] = useState<JournalPostSummary[]>([]);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const inlineFileInputRef = useRef<HTMLInputElement | null>(null);

  const populateFieldsFromPost = useCallback((post: JournalPost | null) => {
    if (!post) {
      setActivePostId(null);
      setPostSource('local');
      setTitle('');
      setSlug('');
      setSlugTouched(false);
      setExcerpt('');
      const emptyHtml = '<p></p>';
      setBodyHtml(emptyHtml);
      setCoverImage('');
      setCategory('Travel Journal');
      setTagsInput('culture, planning');
      setAuthorName('Atlas Global Tours Editorial');
      setStatus('published');
      setPublishedDate(new Date().toISOString().slice(0, 10));
      setMetaDescription('');
      setFocusKeyword('');
      if (editorRef.current) {
        hydrateEditorSafely(editorRef.current, emptyHtml);
      }
      return;
    }

    const html = sanitizeJournalHtml(plainTextToArticleHtml(post.body));
    setActivePostId(post.id);
    setPostSource(post.source || 'local');
    setTitle(post.title || '');
    setSlug(post.slug || '');
    setSlugTouched(true);
    setExcerpt(post.excerpt || '');
    setBodyHtml(html);
    setCoverImage(post.cover_image || '');
    setCategory(post.category || 'Travel Journal');
    setTagsInput((post.tags || []).join(', '));
    setAuthorName(post.authorName || 'Atlas Global Tours Editorial');
    setStatus(post.status === 'draft' ? 'draft' : 'published');
    try {
      setPublishedDate(new Date(post.published_at).toISOString().slice(0, 10));
    } catch {
      setPublishedDate(new Date().toISOString().slice(0, 10));
    }
    setMetaDescription(post.metaDescription || '');
    setFocusKeyword(post.focusKeyword || '');

    if (editorRef.current) {
      hydrateEditorSafely(editorRef.current, html);
    }
  }, []);

  // Load post when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setEditorView('write');
    setLinkPopoverOpen(false);
    setImagePopoverOpen(false);

    if (mode === 'create') {
      populateFieldsFromPost(null);
      return;
    }

    if (initialPost && initialPost.body) {
      populateFieldsFromPost(initialPost);
      return;
    }

    const target = postIdOrSlug || initialPost?.id || initialPost?.slug;
    if (!target) return;

    let cancelled = false;
    setLoadingPost(true);
    (async () => {
      try {
        const res = await apiFetchJson<{ ok?: boolean; post?: JournalPost; error?: string }>(
          `/api/admin/journal/posts/${encodeURIComponent(target)}`
        );
        if (cancelled) return;
        if (res.ok && res.data.ok && res.data.post) {
          populateFieldsFromPost(res.data.post);
        } else {
          setError(res.data?.error || 'Could not load full article for editing.');
        }
      } catch {
        if (!cancelled) setError('Network error while loading article.');
      } finally {
        if (!cancelled) setLoadingPost(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, mode, initialPost, postIdOrSlug, populateFieldsFromPost]);

  // Re-hydrate contentEditable when switching back from Preview to Write
  useEffect(() => {
    if (isOpen && editorView === 'write' && editorRef.current && !loadingPost) {
      hydrateEditorSafely(editorRef.current, bodyHtml);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorView, loadingPost, isOpen]);

  // Fetch internal journal posts for link picker & media library lazily
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/journal/posts')
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.posts)) {
          setJournalPostsList(data.posts as JournalPostSummary[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const loadMediaLibrary = useCallback(async () => {
    setMediaLoading(true);
    try {
      const res = await apiFetchJson<{ ok?: boolean; assets?: MediaAssetOption[] }>('/api/media');
      if (res.ok && Array.isArray(res.data.assets)) {
        setMediaAssets(res.data.assets);
      }
    } catch {
      // ignore
    } finally {
      setMediaLoading(false);
    }
  }, []);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (linkPopoverOpen) {
          setLinkPopoverOpen(false);
        } else if (imagePopoverOpen) {
          setImagePopoverOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, linkPopoverOpen, imagePopoverOpen, onClose]);

  const syncEditorToState = useCallback(() => {
    if (editorRef.current) {
      setBodyHtml(editorRef.current.innerHTML);
    }
  }, []);

  const captureSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current) {
      savedRangeRef.current = null;
      return;
    }
    const range = sel.getRangeAt(0);
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  }, []);

  const execCommand = useCallback(
    (command: string, value?: string) => {
      if (!editorRef.current) return;
      editorRef.current.focus();
      try {
        document.execCommand(command, false, value);
      } catch {
        // Fallback no-op
      }
      syncEditorToState();
    },
    [syncEditorToState]
  );

  const toggleHighlight = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer) || range.collapsed) return;

    const mark = document.createElement('mark');
    try {
      range.surroundContents(mark);
    } catch {
      const fragment = range.extractContents();
      mark.appendChild(fragment);
      range.insertNode(mark);
    }
    syncEditorToState();
  }, [syncEditorToState]);

  const toggleInlineCode = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer) || range.collapsed) return;

    const code = document.createElement('code');
    try {
      range.surroundContents(code);
    } catch {
      const fragment = range.extractContents();
      code.appendChild(fragment);
      range.insertNode(code);
    }
    syncEditorToState();
  }, [syncEditorToState]);

  const openLinkPopover = useCallback(() => {
    captureSelection();
    const sel = window.getSelection();
    const anchor =
      sel && sel.rangeCount > 0
        ? findAncestorAnchor(sel.getRangeAt(0).commonAncestorContainer, editorRef.current)
        : null;

    setImagePopoverOpen(false);
    setLinkSearch('');
    if (anchor) {
      const href = (anchor.getAttribute('href') || '').trim();
      setEditingAnchor(anchor);
      setLinkText(anchor.textContent || '');
      setLinkUrl(href);
      setLinkType(href.startsWith('/') ? 'internal' : 'external');
    } else {
      setEditingAnchor(null);
      const selectedText = savedRangeRef.current ? savedRangeRef.current.toString() : '';
      setLinkText(selectedText);
      setLinkUrl('');
      setLinkType('internal');
    }
    setLinkPopoverOpen(true);
  }, [captureSelection]);

  const applyLink = useCallback(() => {
    setError(null);
    let finalHref = linkUrl.trim();
    if (!finalHref) {
      setError('Enter a destination link URL or pick an internal page/tour.');
      return;
    }

    if (linkType === 'internal') {
      if (!finalHref.startsWith('/')) {
        finalHref = `/${finalHref}`;
      }
      if (!isSafeInternalPath(finalHref)) {
        setError('Internal links must start with "/" (for example, /tours/classic-turkey).');
        return;
      }
    } else {
      if (!/^https?:\/\//i.test(finalHref)) {
        finalHref = `https://${finalHref}`;
      }
      if (!isSafeHttpUrl(finalHref)) {
        setError('External links must be valid public https:// or http:// web addresses.');
        return;
      }
    }

    const editor = editorRef.current;
    if (!editor) return;

    if (editingAnchor && editor.contains(editingAnchor)) {
      editingAnchor.setAttribute('href', finalHref);
      if (linkType === 'external') {
        editingAnchor.setAttribute('target', '_blank');
        editingAnchor.setAttribute('rel', 'noopener noreferrer');
      } else {
        editingAnchor.removeAttribute('target');
        editingAnchor.removeAttribute('rel');
      }
      if (linkText.trim()) {
        editingAnchor.textContent = linkText.trim();
      }
    } else {
      restoreSelection();
      const sel = window.getSelection();
      const anchor = document.createElement('a');
      anchor.setAttribute('href', finalHref);
      if (linkType === 'external') {
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
      }

      if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        const range = sel.getRangeAt(0);
        if (!range.collapsed) {
          const textToUse = linkText.trim();
          const selectedStr = range.toString();
          if (textToUse && textToUse !== selectedStr) {
            range.deleteContents();
            anchor.textContent = textToUse;
          } else {
            anchor.appendChild(range.extractContents());
          }
          range.insertNode(anchor);
        } else {
          anchor.textContent = linkText.trim() || finalHref;
          range.insertNode(anchor);
        }
        // Move cursor cleanly after the inserted link
        const afterRange = document.createRange();
        afterRange.setStartAfter(anchor);
        afterRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(afterRange);
      } else {
        anchor.textContent = linkText.trim() || finalHref;
        const p = document.createElement('p');
        p.appendChild(anchor);
        editor.appendChild(p);
      }
    }

    syncEditorToState();
    setLinkPopoverOpen(false);
    setEditingAnchor(null);
  }, [editingAnchor, linkText, linkType, linkUrl, restoreSelection, syncEditorToState]);

  const removeActiveLink = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editingAnchor && editor.contains(editingAnchor)) {
      const parent = editingAnchor.parentNode;
      if (parent) {
        while (editingAnchor.firstChild) {
          parent.insertBefore(editingAnchor.firstChild, editingAnchor);
        }
        parent.removeChild(editingAnchor);
      }
      syncEditorToState();
    } else {
      execCommand('unlink');
    }
    setLinkPopoverOpen(false);
    setEditingAnchor(null);
  }, [editingAnchor, execCommand, syncEditorToState]);

  const openImagePopover = useCallback(
    (target: 'inline' | 'cover') => {
      if (target === 'inline') {
        captureSelection();
      }
      setLinkPopoverOpen(false);
      setImageTarget(target);
      setImageUrlInput(target === 'cover' ? coverImage : '');
      setImageAltInput(target === 'cover' ? title : '');
      setImageCaptionInput('');
      setImagePopoverOpen(true);
      void loadMediaLibrary();
    },
    [captureSelection, coverImage, loadMediaLibrary, title]
  );

  const insertImageAtCursor = useCallback(
    (url: string, alt: string, caption?: string) => {
      if (!isSafeImageUrl(url)) {
        setError('Image URL must be a valid https:// address or an uploaded Media Library asset.');
        return;
      }

      if (imageTarget === 'cover') {
        setCoverImage(url);
        setImagePopoverOpen(false);
        return;
      }

      const editor = editorRef.current;
      if (!editor) return;
      restoreSelection();

      const figure = document.createElement('figure');
      const img = document.createElement('img');
      img.setAttribute('src', url);
      img.setAttribute('alt', alt.trim() || title || 'Atlas Global Tours photo');
      figure.appendChild(img);

      if (caption && caption.trim()) {
        const figcaption = document.createElement('figcaption');
        figcaption.textContent = caption.trim();
        figure.appendChild(figcaption);
      }

      const spacer = document.createElement('p');
      spacer.appendChild(document.createElement('br'));

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        const range = sel.getRangeAt(0);
        range.collapse(false);
        range.insertNode(spacer);
        range.insertNode(figure);
      } else {
        editor.appendChild(figure);
        editor.appendChild(spacer);
      }

      syncEditorToState();
      setImagePopoverOpen(false);
    },
    [imageTarget, restoreSelection, syncEditorToState, title]
  );

  const handleUploadImageFile = async (file: File, target: 'cover' | 'inline') => {
    setError(null);
    setUploadingTarget(target);
    try {
      const dataUrl = await compressUploadImage(file);
      const res = await apiFetchJson<{ ok?: boolean; asset?: MediaAssetOption; error?: string }>(
        '/api/media',
        {
          method: 'POST',
          body: {
            title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
            category: 'journal',
            dataUrl,
            altText: imageAltInput.trim() || title.trim() || file.name,
          },
        }
      );
      if (!res.ok || !res.data.ok || !res.data.asset) {
        setError(res.data?.error || 'Image upload failed. Please confirm Admin session.');
        return;
      }
      const uploadedUrl = res.data.asset.storageUrl;
      setMediaAssets((prev) => [res.data.asset!, ...prev]);
      if (target === 'cover') {
        setCoverImage(uploadedUrl);
        if (imagePopoverOpen && imageTarget === 'cover') {
          setImagePopoverOpen(false);
        }
      } else {
        setImageUrlInput(uploadedUrl);
        insertImageAtCursor(uploadedUrl, imageAltInput || res.data.asset.title, imageCaptionInput);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingTarget(null);
    }
  };

  // Internal link options (Tours + Journal Articles + Site Pages)
  const internalLinkOptions = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    const allOptions: Array<{ label: string; path: string; group: string }> = [
      ...CORE_INTERNAL_ROUTES,
      ...tours.map((t) => ({
        label: t.title,
        path: `/tours/${t.slug}`,
        group: 'Tours',
      })),
      ...journalPostsList
        .filter((p) => p.id !== activePostId)
        .slice(0, 60)
        .map((p) => ({
          label: p.title,
          path: `/blog/${p.slug}`,
          group: 'Journal Articles',
        })),
    ];

    if (!q) return allOptions.slice(0, 30);
    return allOptions
      .filter((item) => item.label.toLowerCase().includes(q) || item.path.toLowerCase().includes(q))
      .slice(0, 30);
  }, [tours, journalPostsList, linkSearch, activePostId]);

  const wordStats = useMemo(() => {
    const plain = stripHtmlTags(bodyHtml);
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    const readMin = estimateReadingTimeMinutes(bodyHtml);
    return { words, readMin };
  }, [bodyHtml]);

  const handleSave = async () => {
    setError(null);
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Please enter a blog article title.');
      return;
    }

    const latestHtml =
      editorView === 'write' && editorRef.current ? editorRef.current.innerHTML : bodyHtml;
    const sanitizedBody = sanitizeJournalHtml(latestHtml);

    if (coverImage.trim() && !isSafeImageUrl(coverImage.trim())) {
      setError('Cover image must be a valid https:// URL or an uploaded Media Library asset.');
      return;
    }

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const payload = {
      title: cleanTitle,
      slug: slug.trim() || slugifyTitle(cleanTitle),
      excerpt: excerpt.trim(),
      body: sanitizedBody,
      cover_image: coverImage.trim() || null,
      category: category.trim() || 'Travel Journal',
      tags: parsedTags,
      authorName: authorName.trim() || 'Atlas Global Tours Editorial',
      status,
      published_at: publishedDate ? new Date(`${publishedDate}T12:00:00Z`).toISOString() : undefined,
      metaDescription: metaDescription.trim() || excerpt.trim(),
      focusKeyword: focusKeyword.trim() || undefined,
    };

    setSaving(true);
    try {
      const targetId = activePostId || postIdOrSlug || initialPost?.id || initialPost?.slug;
      const endpoint =
        mode === 'create' || !targetId
          ? '/api/admin/journal/posts'
          : `/api/admin/journal/posts/${encodeURIComponent(targetId)}`;
      const method = mode === 'create' || !targetId ? 'POST' : 'PUT';

      const res = await apiFetchJson<{ ok?: boolean; post?: JournalPost; error?: string }>(
        endpoint,
        {
          method,
          body: payload,
        }
      );

      if (!res.ok || !res.data.ok || !res.data.post) {
        setError(res.data?.error || 'Could not save article. Verify your Master Admin sign-in.');
        return;
      }

      onSaved(res.data.post);
      onClose();
    } catch {
      setError('Network error while saving article.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Write New Blog Post' : 'Edit Blog Post'}
    >
      <div className="flex flex-col w-full max-w-6xl h-[94vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 sm:px-6 py-3.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 items-center justify-center rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 shrink-0">
              <FileText className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  {mode === 'create' ? 'New Journal Article' : 'Admin Blog Editor'}
                </h2>
                {mode === 'edit' && (
                  <span className="rounded bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 text-[0.65rem] font-bold uppercase text-slate-700 dark:text-slate-300">
                    {postSource}
                  </span>
                )}
              </div>
              <p className="text-[0.72rem] text-slate-500 dark:text-slate-400 truncate">
                {wordStats.words.toLocaleString()} words · {wordStats.readMin} min read · Master Admin Only
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Write / Live Preview Switcher */}
            <div className="inline-flex rounded-lg bg-slate-200/80 dark:bg-slate-800 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setEditorView('write')}
                className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
                  editorView === 'write'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Write
              </button>
              <button
                type="button"
                onClick={() => {
                  syncEditorToState();
                  setEditorView('preview');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
                  editorView === 'preview'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Eye className="size-3.5" />
                <span>Preview</span>
              </button>
            </div>

            <button
              type="button"
              disabled={saving || loadingPost}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
              <span>{saving ? 'Saving...' : mode === 'create' ? 'Publish Article' : 'Save Changes'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        {error && (
          <div className="flex items-center gap-2 border-b border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-5 py-2.5 text-xs text-red-700 dark:text-red-300 shrink-0">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loadingPost ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="size-7 animate-spin text-primary" />
            <p className="text-xs font-medium">Loading full article into editor...</p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid lg:grid-cols-12 overflow-hidden">
            {/* LEFT / MAIN WRITING CANVAS */}
            <div className="lg:col-span-8 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-hidden">
              {/* Rich Formatting Toolbar */}
              {editorView === 'write' && (
                <div className="relative border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 px-3 py-2 shrink-0">
                  <div className="flex flex-wrap items-center gap-1">
                    {/* History */}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('undo')}
                      title="Undo"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Undo2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('redo')}
                      title="Redo"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Redo2 className="size-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" />

                    {/* Headings & Paragraph */}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('formatBlock', 'P')}
                      title="Normal Paragraph"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pilcrow className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('formatBlock', 'H2')}
                      title="Heading 2"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Heading2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('formatBlock', 'H3')}
                      title="Heading 3"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Heading3 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('formatBlock', 'H4')}
                      title="Heading 4"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Heading4 className="size-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" />

                    {/* Inline Formatting */}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('bold')}
                      title="Bold (Ctrl+B)"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Bold className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('italic')}
                      title="Italic (Ctrl+I)"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Italic className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('underline')}
                      title="Underline (Ctrl+U)"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Underline className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('strikeThrough')}
                      title="Strikethrough"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Strikethrough className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={toggleHighlight}
                      title="Highlight selected text"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Highlighter className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={toggleInlineCode}
                      title="Inline Code"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Code className="size-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" />

                    {/* Lists & Quote & Divider */}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('insertUnorderedList')}
                      title="Bullet List"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <List className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('insertOrderedList')}
                      title="Numbered List"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ListOrdered className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('formatBlock', 'BLOCKQUOTE')}
                      title="Blockquote"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Quote className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('insertHorizontalRule')}
                      title="Horizontal Divider"
                      className="rounded p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Minus className="size-3.5" />
                    </button>

                    <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-700" />

                    {/* Highlighted Link & Inline Image Buttons */}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={openLinkPopover}
                      title="Add Internal or External Link to selected words (Ctrl+K)"
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        linkPopoverOpen
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-primary/10 text-primary hover:bg-primary/20'
                      }`}
                    >
                      <Link2 className="size-3.5" />
                      <span>Add Link</span>
                    </button>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => openImagePopover('inline')}
                      title="Insert Image into Article"
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        imagePopoverOpen && imageTarget === 'inline'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ImageIcon className="size-3.5" />
                      <span>Insert Image</span>
                    </button>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => execCommand('removeFormat')}
                      title="Clear Formatting"
                      className="ml-auto rounded p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Eraser className="size-3.5" />
                    </button>
                  </div>

                  {/* INTERNAL / EXTERNAL LINK POPOVER */}
                  {linkPopoverOpen && (
                    <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 shadow-lg space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                          <Link2 className="size-4 text-primary" />
                          <span>
                            {editingAnchor ? 'Edit Word Link' : 'Add Internal or External Link'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLinkPopoverOpen(false)}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>

                      {/* Link Type Toggle */}
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                        <button
                          type="button"
                          onClick={() => setLinkType('internal')}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 font-semibold cursor-pointer transition-colors ${
                            linkType === 'internal'
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Sparkles className="size-3.5 text-primary" />
                          <span>Internal Site / Tour Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLinkType('external')}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 font-semibold cursor-pointer transition-colors ${
                            linkType === 'external'
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <ExternalLink className="size-3.5 text-primary" />
                          <span>External Website Link</span>
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-[0.7rem] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Anchor Words (Visible Text)
                          </label>
                          <input
                            type="text"
                            value={linkText}
                            onChange={(e) => setLinkText(e.target.value)}
                            placeholder="e.g. Cappadocia Classic Tour"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.7rem] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            {linkType === 'internal' ? 'Internal Path (/tours/...)' : 'External URL (https://...)'}
                          </label>
                          <input
                            type="text"
                            value={linkUrl}
                            onChange={(e) => setLinkUrl(e.target.value)}
                            placeholder={
                              linkType === 'internal'
                                ? '/tours/classic-turkey-tour'
                                : 'https://whc.unesco.org/...'
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                      </div>

                      {/* Searchable Internal Page & Tour Picker */}
                      {linkType === 'internal' && (
                        <div className="space-y-1.5">
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                            <input
                              type="text"
                              value={linkSearch}
                              onChange={(e) => setLinkSearch(e.target.value)}
                              placeholder="Search Atlas tours, journal articles, or pages..."
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                          <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                            {internalLinkOptions.map((opt) => (
                              <button
                                key={`${opt.group}-${opt.path}`}
                                type="button"
                                onClick={() => {
                                  setLinkUrl(opt.path);
                                  if (!linkText.trim()) setLinkText(opt.label);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer ${
                                  linkUrl === opt.path ? 'bg-primary/10 text-primary' : ''
                                }`}
                              >
                                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                  {opt.label}
                                </span>
                                <span className="shrink-0 font-mono text-[0.65rem] text-slate-400">
                                  {opt.group} · {opt.path}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div>
                          {editingAnchor && (
                            <button
                              type="button"
                              onClick={removeActiveLink}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 dark:border-red-900/60 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            >
                              <Unlink className="size-3.5" />
                              <span>Remove Link</span>
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setLinkPopoverOpen(false)}
                            className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={applyLink}
                            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
                          >
                            <Check className="size-3.5" />
                            <span>Apply Link</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* IMAGE UPLOAD / MEDIA LIBRARY / URL POPOVER */}
                  {imagePopoverOpen && (
                    <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 shadow-lg space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                          <ImageIcon className="size-4 text-primary" />
                          <span>
                            {imageTarget === 'cover'
                              ? 'Select or Upload Cover Photo'
                              : 'Insert Photograph into Article'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setImagePopoverOpen(false)}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="block text-[0.7rem] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Image URL
                          </label>
                          <input
                            type="text"
                            value={imageUrlInput}
                            onChange={(e) => setImageUrlInput(e.target.value)}
                            placeholder="https://... or /api/media/..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.7rem] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Alt Text (SEO &amp; Accessibility)
                          </label>
                          <input
                            type="text"
                            value={imageAltInput}
                            onChange={(e) => setImageAltInput(e.target.value)}
                            placeholder="Describe the scene..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                      </div>

                      {imageTarget === 'inline' && (
                        <div>
                          <label className="block text-[0.7rem] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Photo Caption (Optional)
                          </label>
                          <input
                            type="text"
                            value={imageCaptionInput}
                            onChange={(e) => setImageCaptionInput(e.target.value)}
                            placeholder="e.g. Hot air balloons rising over Goreme Valley at sunrise"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <input
                            ref={inlineFileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadImageFile(file, imageTarget);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            disabled={uploadingTarget !== null}
                            onClick={() => inlineFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                          >
                            {uploadingTarget ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Upload className="size-3.5" />
                            )}
                            <span>{uploadingTarget ? 'Uploading...' : 'Upload From Computer'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setImagePopoverOpen(false)}
                            className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={!imageUrlInput.trim()}
                            onClick={() =>
                              insertImageAtCursor(imageUrlInput.trim(), imageAltInput, imageCaptionInput)
                            }
                            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-45 cursor-pointer"
                          >
                            <Check className="size-3.5" />
                            <span>{imageTarget === 'cover' ? 'Use Cover Photo' : 'Insert Image'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Media Library Quick Picker */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          Media Library ({mediaAssets.length})
                        </p>
                        {mediaLoading ? (
                          <div className="flex items-center gap-2 py-3 text-slate-400">
                            <Loader2 className="size-3.5 animate-spin" />
                            <span>Loading Media Library...</span>
                          </div>
                        ) : mediaAssets.length === 0 ? (
                          <p className="text-[0.7rem] text-slate-400">
                            No saved Media Library photos yet. Upload one above or paste any https:// URL.
                          </p>
                        ) : (
                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-28 overflow-y-auto">
                            {mediaAssets.slice(0, 24).map((asset) => (
                              <button
                                key={asset.id}
                                type="button"
                                onClick={() => {
                                  setImageUrlInput(asset.storageUrl);
                                  if (!imageAltInput.trim()) setImageAltInput(asset.altText || asset.title);
                                }}
                                title={asset.title}
                                className={`relative aspect-16/10 overflow-hidden rounded-md border cursor-pointer ${
                                  imageUrlInput === asset.storageUrl
                                    ? 'border-primary ring-2 ring-primary'
                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary'
                                }`}
                              >
                                <img
                                  src={asset.storageUrl}
                                  alt={asset.altText || asset.title}
                                  className="size-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Title + Editable Canvas or Live Preview */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-5 bg-white dark:bg-slate-950">
                {editorView === 'write' ? (
                  <>
                    <div>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setTitle(nextTitle);
                          if (!slugTouched) {
                            setSlug(slugifyTitle(nextTitle));
                          }
                        }}
                        placeholder="Article headline..."
                        className="w-full bg-transparent font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-700 focus:outline-none border-b border-transparent focus:border-slate-200 dark:focus:border-slate-800 pb-2"
                      />
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
                      <div
                        ref={editorRef}
                        contentEditable
                        suppressContentEditableWarning
                        onInput={syncEditorToState}
                        onKeyUp={captureSelection}
                        onMouseUp={captureSelection}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                            e.preventDefault();
                            openLinkPopover();
                          }
                        }}
                        aria-label="Blog article content editor"
                        className="min-h-[380px] p-5 text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mt-5 [&_h3]:mb-2 [&_h4]:font-display [&_h4]:text-lg [&_h4]:font-bold [&_h4]:mt-4 [&_h4]:mb-2 [&_p]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-3 [&_li]:my-1 [&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-4 [&_blockquote]:text-slate-600 dark:[&_blockquote]:text-slate-300 [&_a]:text-primary [&_a]:underline [&_a]:font-medium [&_mark]:bg-primary/20 [&_mark]:px-1 [&_mark]:rounded [&_code]:bg-slate-100 dark:[&_code]:bg-slate-800 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-xs [&_img]:rounded-xl [&_img]:my-4 [&_img]:max-h-96 [&_img]:w-full [&_img]:object-cover [&_figcaption]:text-center [&_figcaption]:text-xs [&_figcaption]:text-slate-500 [&_figcaption]:italic [&_hr]:my-6 [&_hr]:border-slate-200 dark:[&_hr]:border-slate-800"
                      />
                    </div>

                    <p className="text-[0.7rem] text-slate-400">
                      Tip: Highlight any words in your article and click <strong>Add Link</strong> (or press <kbd className="rounded border border-slate-300 dark:border-slate-700 px-1 py-0.5 font-mono text-[0.65rem]">Ctrl+K</kbd>) to attach an internal Atlas tour/page link or an external website URL.
                    </p>
                  </>
                ) : (
                  <div className="max-w-2xl mx-auto space-y-6 py-2">
                    <div className="space-y-2">
                      <span className="eyebrow text-primary">{category || 'Travel Journal'}</span>
                      <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground leading-tight">
                        {title || 'Untitled Article'}
                      </h1>
                      {excerpt && (
                        <p className="text-sm sm:text-base text-muted-foreground italic border-l-2 border-primary pl-4">
                          {excerpt}
                        </p>
                      )}
                    </div>
                    {coverImage && isSafeImageUrl(coverImage) && (
                      <div className="aspect-16/9 overflow-hidden rounded-xl border border-border bg-muted">
                        <img src={coverImage} alt={title} className="size-full object-cover" />
                      </div>
                    )}
                    <SafeArticleContent content={bodyHtml} format="html" />
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT SIDEBAR: COVER IMAGE, URL LINK (SLUG), EXCERPT, TAGS & SEO */}
            <aside className="lg:col-span-4 overflow-y-auto bg-slate-50/70 dark:bg-slate-900/50 p-5 space-y-5 text-xs">
              {/* Cover Image */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                    Featured Cover Image
                  </label>
                  {coverImage && (
                    <button
                      type="button"
                      onClick={() => setCoverImage('')}
                      className="inline-flex items-center gap-1 text-[0.68rem] text-red-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {coverImage && isSafeImageUrl(coverImage) ? (
                  <div className="relative aspect-16/9 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    <img src={coverImage} alt={title || 'Cover preview'} className="size-full object-cover" />
                  </div>
                ) : (
                  <div className="aspect-16/9 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 flex flex-col items-center justify-center gap-1.5 text-slate-400">
                    <ImageIcon className="size-6 opacity-60" />
                    <span className="text-[0.7rem]">No cover image selected</span>
                  </div>
                )}

                <input
                  type="text"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  placeholder="Paste https:// image URL or /api/media/..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    ref={coverFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadImageFile(file, 'cover');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingTarget !== null}
                    onClick={() => coverFileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                  >
                    {uploadingTarget === 'cover' ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    <span>Upload Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openImagePopover('cover')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ImageIcon className="size-3.5" />
                    <span>Media Library</span>
                  </button>
                </div>
              </div>

              {/* Article URL Link (Slug) */}
              <div className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Globe className="size-3" />
                    <span>Article Link (Slug)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSlug(slugifyTitle(title));
                      setSlugTouched(true);
                    }}
                    className="text-[0.68rem] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Generate from title
                  </button>
                </div>
                <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-primary">
                  <span className="bg-slate-100 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[0.7rem] text-slate-500 border-r border-slate-200 dark:border-slate-800">
                    /blog/
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                    }}
                    placeholder="article-url-slug"
                    className="flex-1 bg-transparent px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Publish Status & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value === 'draft' ? 'draft' : 'published')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="published">Published (Live)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                    Publish Date
                  </label>
                  <input
                    type="date"
                    value={publishedDate}
                    onChange={(e) => setPublishedDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Category & Author */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Travel Journal"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                    Author
                  </label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Atlas Global Tours Editorial"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Excerpt */}
              <div className="space-y-1">
                <label className="block font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                  Summary Excerpt
                </label>
                <textarea
                  rows={3}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="Short editorial teaser displayed on the Journal index and top of article..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                />
              </div>

              {/* Tags */}
              <div className="space-y-1">
                <label className="block font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="turkey, culture, planning"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* SEO Metadata */}
              <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="font-bold uppercase tracking-wider text-[0.68rem] text-slate-500 dark:text-slate-400">
                  SEO Settings
                </p>
                <div className="space-y-1">
                  <label className="block text-[0.7rem] font-medium text-slate-600 dark:text-slate-300">
                    Focus Keyword
                  </label>
                  <input
                    type="text"
                    value={focusKeyword}
                    onChange={(e) => setFocusKeyword(e.target.value)}
                    placeholder="e.g. Cappadocia hot air balloon guide"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[0.7rem] font-medium text-slate-600 dark:text-slate-300">
                    Meta Description
                  </label>
                  <textarea
                    rows={2}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder="Search engine snippet (recommended under 160 chars)"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                  />
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
