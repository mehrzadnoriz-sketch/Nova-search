import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Image as ImageIcon, X } from 'lucide-react';
import type { CopyDict } from '../i18n';
import type { BookmarkItem, ImageResult } from '../types';
import { isSafeHttpUrl } from '../utils/safe';

interface ImageResultsProps {
  images: ImageResult[];
  related?: string[];
  copy: CopyDict;
  isBookmarked: (url: string) => boolean;
  onToggleBookmark: (item: Omit<BookmarkItem, 'id' | 'savedAt'>) => void;
  onSearchRelated: (q: string) => void;
}

export function ImageResults({
  images,
  related = [],
  copy,
  isBookmarked,
  onToggleBookmark,
  onSearchRelated,
}: ImageResultsProps) {
  const [selected, setSelected] = useState<ImageResult | null>(null);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const markFailed = (id: string) => {
    setFailedIds((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="space-y-6 animate-nova-in">
      {related.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {related.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onSearchRelated(term)}
              className="rounded-lg border border-hairline bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink hover:border-violet-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {images.map((img) => {
          if (!isSafeHttpUrl(img.thumbnailUrl) || !isSafeHttpUrl(img.sourceUrl)) return null;
          const failed = failedIds[img.id];
          const saved = isBookmarked(img.sourceUrl);
          return (
            <article
              key={img.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface transition-all duration-200 hover:border-violet-500/40 hover:-translate-y-0.5"
            >
              <button
                type="button"
                onClick={() => setSelected(img)}
                className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle cursor-pointer text-start"
              >
                {failed ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800/40 to-violet-950/40 p-4 text-center text-ink-muted">
                    <ImageIcon className="h-7 w-7 opacity-60" />
                    <span className="text-xs line-clamp-2">{img.title}</span>
                  </div>
                ) : (
                  <img
                    src={img.thumbnailUrl}
                    alt={img.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => markFailed(img.id)}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
              </button>

              <div className="flex items-start justify-between gap-2 p-3">
                <button
                  type="button"
                  onClick={() => setSelected(img)}
                  className="min-w-0 text-start cursor-pointer"
                >
                  <p className="text-xs font-medium text-ink truncate" dir="auto">
                    {img.title}
                  </p>
                  <p className="text-[11px] text-ink-muted truncate font-mono mt-0.5" dir="ltr">
                    {img.domain}
                    {img.width && img.height ? ` · ${img.width}×${img.height}` : ''}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onToggleBookmark({
                      title: img.title,
                      url: img.sourceUrl,
                      domain: img.domain,
                      snippet: img.description || '',
                      type: 'images',
                      thumbnailUrl: img.thumbnailUrl,
                    })
                  }
                  aria-label={saved ? copy.savedPage : copy.savePage}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    saved
                      ? 'text-violet-600 dark:text-purple-400 bg-violet-500/12'
                      : 'text-ink-muted hover:text-ink hover:bg-slate-500/10'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 sm:p-6 animate-nova-in"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
        >
          <div
            className="nova-glass-panel relative grid w-full max-w-5xl grid-cols-1 md:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.6fr)] overflow-hidden rounded-3xl shadow-2xl max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label={copy.close}
              className="absolute top-3 end-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center justify-center bg-black/90 p-4 max-h-[55vh] md:max-h-[85vh]">
              <img
                src={selected.thumbnailUrl}
                alt={selected.title}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full rounded-xl object-contain"
              />
            </div>

            <div className="flex flex-col justify-between gap-6 p-6 overflow-y-auto">
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-ink leading-snug" dir="auto">
                  {selected.title}
                </h3>
                {selected.description && (
                  <p className="text-sm text-ink-secondary leading-relaxed" dir="auto">
                    {selected.description}
                  </p>
                )}
                <div className="space-y-1.5 pt-3 border-t border-hairline text-xs text-ink-muted">
                  <div className="flex items-center justify-between gap-2">
                    <span>{copy.dimensions}</span>
                    <span className="font-mono tabular-nums text-ink-secondary" dir="ltr">
                      {selected.width && selected.height
                        ? `${selected.width} × ${selected.height}`
                        : '—'}
                    </span>
                  </div>
                  {selected.license && (
                    <div className="flex items-center justify-between gap-2">
                      <span>{copy.license}</span>
                      <span className="text-ink-secondary truncate" dir="ltr">
                        {selected.license}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {isSafeHttpUrl(selected.sourceUrl) && (
                  <a
                    href={selected.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nova-btn-primary inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium"
                  >
                    <span>{copy.openImageSource}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onToggleBookmark({
                      title: selected.title,
                      url: selected.sourceUrl,
                      domain: selected.domain,
                      snippet: selected.description || '',
                      type: 'images',
                      thumbnailUrl: selected.thumbnailUrl,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-hairline px-5 py-2.5 text-sm font-medium text-ink-secondary hover:text-ink bg-surface-hover transition-colors cursor-pointer"
                >
                  <Bookmark
                    className={`h-4 w-4 ${
                      isBookmarked(selected.sourceUrl)
                        ? 'fill-current text-violet-500 dark:text-purple-400'
                        : ''
                    }`}
                  />
                  <span>
                    {isBookmarked(selected.sourceUrl) ? copy.savedPage : copy.savePage}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
