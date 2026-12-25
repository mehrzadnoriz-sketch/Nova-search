import { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Search,
} from 'lucide-react';
import type { CopyDict } from '../i18n';
import type { BookmarkItem, CitationSource, WebResult } from '../types';
import { getDisplayUrl, getDomainInitial, getDomainTint, isSafeHttpUrl } from '../utils/safe';

interface WebResultsProps {
  results: WebResult[];
  overview?: string;
  sources?: CitationSource[];
  related?: string[];
  copy: CopyDict;
  isBookmarked: (url: string) => boolean;
  onToggleBookmark: (item: Omit<BookmarkItem, 'id' | 'savedAt'>) => void;
  onSearchRelated: (q: string) => void;
}

export function WebResults({
  results,
  overview,
  sources = [],
  related = [],
  copy,
  isBookmarked,
  onToggleBookmark,
  onSearchRelated,
}: WebResultsProps) {
  const [expandedOverview, setExpandedOverview] = useState(true);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-10 items-start animate-nova-in">
      <div className="min-w-0 space-y-6">
        {overview && (
          <section className="rounded-2xl border border-violet-500/20 dark:border-purple-400/20 bg-white/80 dark:bg-[#0B1328]/85 p-5 sm:p-6 shadow-[0_12px_40px_-24px_rgba(124,58,237,0.35)]">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h2 className="text-sm font-semibold text-violet-700 dark:text-purple-300">
                {copy.aiOverview}
              </h2>
              <button
                type="button"
                onClick={() => setExpandedOverview((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                <span>{expandedOverview ? copy.showLess : copy.showMore}</span>
                {expandedOverview ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {expandedOverview && (
              <>
                <p className="text-[15px] leading-7 text-ink" dir="auto">
                  {overview}
                </p>

                {sources.length > 0 && (
                  <div className="mt-4 pt-3.5 border-t border-hairline flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
                    <span className="font-medium text-ink-secondary">{copy.sourcesLabel}:</span>
                    {sources.slice(0, 4).map((src) =>
                      isSafeHttpUrl(src.url) ? (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-link hover:underline transition-colors max-w-[180px] truncate"
                          dir="ltr"
                        >
                          <span className="truncate">{src.domain}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                        </a>
                      ) : null
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
          {results.map((item) => {
            if (!isSafeHttpUrl(item.url)) return null;
            const saved = isBookmarked(item.url);
            return (
              <article
                key={item.id}
                className="group py-5 first:pt-1 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0 mb-2">
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-xs font-semibold ${getDomainTint(
                        item.domain
                      )}`}
                    >
                      {getDomainInitial(item.domain)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-ink-secondary truncate">
                        <span className="font-medium text-ink truncate">
                          {item.siteName || item.domain}
                        </span>
                        {item.date && (
                          <>
                            <span aria-hidden="true" className="text-ink-muted">·</span>
                            <span className="text-ink-muted whitespace-nowrap shrink-0">
                              {item.date}
                            </span>
                          </>
                        )}
                      </div>
                      <p
                        className="text-xs text-ink-muted truncate font-mono"
                        dir="ltr"
                        style={{ textAlign: 'start' }}
                      >
                        {getDisplayUrl(item.url)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onToggleBookmark({
                        title: item.title,
                        url: item.url,
                        domain: item.domain,
                        snippet: item.snippet,
                        type: 'web',
                      })
                    }
                    aria-label={saved ? copy.savedPage : copy.savePage}
                    title={saved ? copy.savedPage : copy.savePage}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      saved
                        ? 'text-violet-600 dark:text-purple-400 bg-violet-500/12'
                        : 'text-ink-muted hover:text-ink hover:bg-slate-500/10'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-lg sm:text-[19px] font-semibold leading-snug text-link group-hover:underline decoration-violet-400/60 underline-offset-4 transition-colors mb-1.5"
                  dir="auto"
                >
                  {item.title}
                </a>

                {item.snippet && (
                  <p className="text-sm sm:text-[15px] leading-6 text-ink-secondary max-w-3xl" dir="auto">
                    {item.snippet}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {(related.length > 0 || sources.length > 0) && (
        <aside className="space-y-6 lg:sticky lg:top-36">
          {related.length > 0 && (
            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <h3 className="text-sm font-semibold text-ink mb-3.5">
                {copy.relatedSearches}
              </h3>
              <ul className="space-y-1.5">
                {related.map((term) => (
                  <li key={term}>
                    <button
                      type="button"
                      onClick={() => onSearchRelated(term)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-sm text-ink-secondary hover:text-ink bg-surface-hover transition-colors cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 text-violet-500 dark:text-purple-400" />
                      <span className="truncate" dir="auto">{term}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {sources.length > 0 && (
            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <h3 className="text-sm font-semibold text-ink mb-3">
                {copy.sourcesLabel}
              </h3>
              <ul className="space-y-2.5">
                {sources.slice(0, 6).map((src) =>
                  isSafeHttpUrl(src.url) ? (
                    <li key={src.url}>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-start justify-between gap-2 text-xs text-ink-secondary hover:text-ink transition-colors"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium text-ink group-hover:text-link truncate" dir="auto">
                            {src.title}
                          </span>
                          <span className="block text-ink-muted font-mono truncate" dir="ltr">
                            {src.domain}
                          </span>
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 mt-0.5 text-ink-muted group-hover:text-link" />
                      </a>
                    </li>
                  ) : null
                )}
              </ul>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
