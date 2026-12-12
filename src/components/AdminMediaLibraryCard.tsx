import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetchJson } from '../utils/apiClient';

export interface MediaAssetItem {
  id: string;
  title: string;
  category: string;
  mimeType: string;
  byteSize: number;
  storageUrl: string;
  altText?: string | null;
  createdAt: string;
}

interface AdminMediaLibraryCardProps {
  onBanner: (msg: string) => void;
}

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Assets' },
  { id: 'tour', label: 'Tour Photos' },
  { id: 'hero', label: 'Hero & Banners' },
  { id: 'destination', label: 'Destinations' },
  { id: 'journal', label: 'Journal' },
  { id: 'general', label: 'General' },
];

const CATEGORY_LABELS: Record<string, string> = {
  tour: 'Tour Photo',
  hero: 'Hero / Banner',
  destination: 'Destination',
  journal: 'Journal',
  general: 'General',
};

async function compressImageToDataUrl(file: File): Promise<string> {
  if (file.size <= 900 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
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
      resolve(canvas.toDataURL('image/webp', 0.84));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to process selected image.'));
    };
    img.src = objectUrl;
  });
}

function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export const AdminMediaLibraryCard: React.FC<AdminMediaLibraryCardProps> = ({ onBanner }) => {
  const [assets, setAssets] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Upload / Link fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('tour');
  const [externalUrl, setExternalUrl] = useState('');

  // Filtering & state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchJson<{ ok?: boolean; assets?: MediaAssetItem[]; error?: string }>(
        '/api/media'
      );
      if (res.ok && Array.isArray(res.data.assets)) {
        setAssets(res.data.assets);
      } else if (res.data?.error) {
        setError(res.data.error);
      }
    } catch {
      setError('Unable to load media library right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const uploadFile = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await apiFetchJson<{ ok?: boolean; asset?: MediaAssetItem; error?: string }>(
        '/api/media',
        {
          method: 'POST',
          body: {
            title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
            category,
            dataUrl,
            altText: title.trim() || file.name,
          },
        }
      );
      if (!res.ok || !res.data.ok || !res.data.asset) {
        setError(res.data.error || 'Upload failed. Please verify your administrator session.');
        return;
      }
      setAssets((prev) => [res.data.asset!, ...prev]);
      setTitle('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      onBanner(`Uploaded "${res.data.asset.title}" to Media Library`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadFile(file);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await uploadFile(file);
    }
  };

  const handleAddExternalUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalUrl.trim()) return;
    setError(null);
    setUploading(true);
    try {
      const res = await apiFetchJson<{ ok?: boolean; asset?: MediaAssetItem; error?: string }>(
        '/api/media',
        {
          method: 'POST',
          body: {
            title: title.trim() || 'CDN Image Asset',
            category,
            externalUrl: externalUrl.trim(),
            altText: title.trim() || 'Atlas Global Tours image',
          },
        }
      );
      if (!res.ok || !res.data.ok || !res.data.asset) {
        setError(res.data.error || 'Could not save image URL.');
        return;
      }
      setAssets((prev) => [res.data.asset!, ...prev]);
      setTitle('');
      setExternalUrl('');
      onBanner(`Saved "${res.data.asset.title}" to Media Library`);
    } catch {
      setError('Unable to save image URL.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (asset: MediaAssetItem) => {
    setDeletingId(asset.id);
    setError(null);
    try {
      const res = await apiFetchJson<{ ok?: boolean; error?: string }>(
        `/api/media/${encodeURIComponent(asset.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok || !res.data.ok) {
        setError(res.data.error || 'Could not delete image.');
        return;
      }
      setAssets((prev) => prev.filter((item) => item.id !== asset.id));
      setConfirmDeleteId(null);
      onBanner(`Removed "${asset.title}" from Media Library`);
    } catch {
      setError('Unable to delete image.');
    } finally {
      setDeletingId(null);
    }
  };

  const resolvePublicUrl = (asset: MediaAssetItem) =>
    asset.storageUrl.startsWith('/')
      ? `${window.location.origin}${asset.storageUrl}`
      : asset.storageUrl;

  const copyAssetUrl = async (asset: MediaAssetItem) => {
    try {
      await navigator.clipboard.writeText(resolvePublicUrl(asset));
      setCopiedId(asset.id);
      window.setTimeout(() => setCopiedId(null), 1800);
      onBanner('Copied permanent image URL to clipboard');
    } catch {
      // clipboard unavailable
    }
  };

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      const matchesCat = categoryFilter === 'all' || asset.category === categoryFilter;
      const matchesQuery =
        !q ||
        asset.title.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q) ||
        asset.storageUrl.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [assets, searchQuery, categoryFilter]);

  const totalSizeKb = useMemo(
    () => Math.round(assets.reduce((sum, a) => sum + (a.byteSize || 0), 0) / 1024),
    [assets]
  );

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Media &amp; Image Library
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload optimized photography or register CDN image URLs, then copy permanent links for
            tours, banners, destinations, and journal posts.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">{assets.length}</strong>{' '}
            assets
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">
              {totalSizeKb.toLocaleString()} KB
            </strong>{' '}
            stored
          </span>
          <button
            type="button"
            onClick={() => void loadAssets()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload & External CDN Bar (Flat single-elevation surface) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Shared Asset Metadata */}
          <div className="lg:col-span-12 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Asset Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cappadocia Hot Air Balloons Dawn"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              >
                <option value="tour">Tour Photo</option>
                <option value="hero">Hero / Banner</option>
                <option value="destination">Destination</option>
                <option value="journal">Journal Article</option>
                <option value="general">General</option>
              </select>
            </div>
          </div>

          {/* Left: Drag & Drop File Upload */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`lg:col-span-6 rounded-lg border border-dashed p-5 flex flex-col justify-between transition-colors ${
              dragActive
                ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/60'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40'
            }`}
          >
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Upload Image File
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Drop a JPG, PNG, WebP, GIF, or AVIF here. Large photos auto-compress to WebP (up to
                2 MB).
              </p>
            </div>
            <div className="mt-4">
              <label className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer whitespace-nowrap">
                {uploading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Upload className="size-3.5" />
                )}
                <span>{uploading ? 'Uploading...' : 'Select Image File'}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  disabled={uploading}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Right: External CDN / CloudFront URL */}
          <form
            onSubmit={handleAddExternalUrl}
            className="lg:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-5 flex flex-col justify-between"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Save External CDN URL
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Register an existing CloudFront, S3, or CDN image link so your team can reuse it
                with one click.
              </p>
            </div>
            <div className="mt-4 flex gap-2">
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://d25tul17qsylcj.cloudfront.net/photo.jpg"
                className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
              <button
                type="submit"
                disabled={uploading || !externalUrl.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Link2 className="size-3.5" />
                <span>Save URL</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter assets by title or URL..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
      </div>

      {/* Asset Grid */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden animate-pulse"
            >
              <div className="aspect-video bg-slate-100 dark:bg-slate-800" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-14 text-center">
          <ImageIcon className="mx-auto size-8 text-slate-300 dark:text-slate-700" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            {assets.length === 0 ? 'No media assets uploaded yet' : 'No matching assets'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {assets.length === 0
              ? 'Upload your first image or save a CDN URL above to generate permanent links ready for any tour or homepage banner.'
              : 'Adjust your category filter or search query to see other saved media.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAssets.map((asset) => {
            const isBroken = Boolean(brokenImageIds[asset.id]);
            return (
              <article
                key={asset.id}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col"
              >
                <div className="aspect-video w-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                  {isBroken ? (
                    <div className="flex flex-col items-center gap-1.5 text-slate-400 px-4 text-center">
                      <ImageIcon className="size-6" />
                      <span className="text-xs truncate max-w-full">{asset.title}</span>
                    </div>
                  ) : (
                    <img
                      src={asset.storageUrl}
                      alt={asset.altText || asset.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImageIds((prev) => ({ ...prev, [asset.id]: true }))
                      }
                      className="size-full object-cover"
                    />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {asset.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{CATEGORY_LABELS[asset.category] || asset.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {asset.byteSize > 0
                          ? `${Math.max(1, Math.round(asset.byteSize / 1024))} KB`
                          : 'External CDN'}
                      </span>
                      {asset.createdAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateShort(asset.createdAt)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => void copyAssetUrl(asset)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === asset.id ? (
                        <>
                          <Check className="size-3.5 text-emerald-600" />
                          <span>Copied URL</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>

                    <a
                      href={resolvePublicUrl(asset)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                      title="Open full image"
                    >
                      <ExternalLink className="size-3.5" />
                    </a>

                    {confirmDeleteId === asset.id ? (
                      <button
                        type="button"
                        disabled={deletingId === asset.id}
                        onClick={() => void handleDelete(asset)}
                        className="rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {deletingId === asset.id ? 'Removing...' : 'Confirm'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(asset.id)}
                        className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-red-600 hover:border-red-200 dark:hover:border-red-900 cursor-pointer"
                        title="Remove asset"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
