import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Play, Video as VideoIcon, X } from 'lucide-react';
import type { CopyDict } from '../i18n';
import type { BookmarkItem, VideoResult } from '../types';
import { isSafeHttpUrl } from '../utils/safe';

interface VideoResultsProps {
  videos: VideoResult[];
  related?: string[];
  copy: CopyDict;
  isBookmarked: (url: string) => boolean;
  onToggleBookmark: (item: Omit<BookmarkItem, 'id' | 'savedAt'>) => void;
  onSearchRelated: (q: string) => void;
}

export function VideoResults({
  videos,
  related = [],
  copy,
  isBookmarked,
  onToggleBookmark,
  onSearchRelated,
}: VideoResultsProps) {
  const [activeVideo, setActiveVideo] = useState<VideoResult | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!activeVideo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveVideo(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeVideo]);

  const validYoutubeEmbed = (id?: string) =>
    id && /^[a-zA-Z0-9_-]{11}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
      : null;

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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {videos.map((vid) => {
          if (!isSafeHttpUrl(vid.url)) return null;
          const saved = isBookmarked(vid.url);
          const canEmbed = Boolean(validYoutubeEmbed(vid.youtubeId));
          const showThumb = vid.thumbnailUrl && isSafeHttpUrl(vid.thumbnailUrl) && !failedThumbs[vid.id];

          const thumbContent = (
            <>
              {showThumb ? (
                <img
                  src={vid.thumbnailUrl}
                  alt={vid.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedThumbs((prev) => ({ ...prev, [vid.id]: true }))}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0B1224] via-violet-950/70 to-indigo-950/80 text-purple-200/80">
                  <VideoIcon className="h-9 w-9 opacity-80" />
                  <span className="text-xs font-medium">{vid.platform || vid.domain}</span>
                </div>
              )}

              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
              />

              <span className="absolute inset-0 flex items-center justify-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-violet-600/90 text-white shadow-[0_0_24px_rgba(147,51,234,0.65)] transition-transform duration-200 group-hover:scale-110">
                  <Play className="h-5 w-5 fill-current ms-0.5" />
                </span>
              </span>

              {vid.duration && (
                <span className="absolute bottom-2.5 end-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
                  {vid.duration}
                </span>
              )}
            </>
          );

          return (
            <article
              key={vid.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface transition-all duration-200 hover:border-violet-500/40 hover:-translate-y-0.5"
            >
              {canEmbed ? (
                <button
                  type="button"
                  onClick={() => setActiveVideo(vid)}
                  className="relative block aspect-video w-full overflow-hidden bg-slate-950 cursor-pointer"
                  aria-label={`${copy.watchVideo}: ${vid.title}`}
                >
                  {thumbContent}
                </button>
              ) : (
                <a
                  href={vid.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative block aspect-video w-full overflow-hidden bg-slate-950"
                  aria-label={`${copy.watchVideo}: ${vid.title}`}
                >
                  {thumbContent}
                </a>
              )}

              <div className="flex flex-1 flex-col justify-between p-4 gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <a
                      href={vid.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm sm:text-[15px] font-semibold leading-snug text-ink group-hover:text-link transition-colors line-clamp-2"
                      dir="auto"
                    >
                      {vid.title}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleBookmark({
                          title: vid.title,
                          url: vid.url,
                          domain: vid.domain,
                          snippet: vid.snippet,
                          type: 'videos',
                          thumbnailUrl: vid.thumbnailUrl,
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

                  {vid.snippet && (
                    <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed" dir="auto">
                      {vid.snippet}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-ink-muted pt-2 border-t border-hairline">
                  <span className="truncate font-medium text-ink-secondary">
                    {vid.channel || vid.platform || vid.domain}
                  </span>
                  {vid.date && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap shrink-0">{vid.date}</span>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {activeVideo && validYoutubeEmbed(activeVideo.youtubeId) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 backdrop-blur-md p-4 sm:p-6 animate-nova-in"
          onClick={() => setActiveVideo(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
        >
          <div
            className="nova-glass-panel relative w-full max-w-4xl overflow-hidden rounded-3xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-hairline">
              <h3 className="text-sm sm:text-base font-semibold text-ink truncate" dir="auto">
                {activeVideo.title}
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activeVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink bg-surface-hover transition-colors"
                >
                  <span>{copy.openSite}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  aria-label={copy.close}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:text-ink bg-surface-hover transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-black">
              <iframe
                src={validYoutubeEmbed(activeVideo.youtubeId)!}
                title={activeVideo.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
