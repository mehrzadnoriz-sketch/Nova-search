import { Bookmark, ExternalLink, Search } from 'lucide-react';
import type { CopyDict } from '../i18n';
import type { BookmarkItem, NewsResult } from '../types';
import { getDomainInitial, getDomainTint, isSafeHttpUrl } from '../utils/safe';

interface NewsResultsProps {
  articles: NewsResult[];
  overview?: string;
  related?: string[];
  copy: CopyDict;
  isBookmarked: (url: string) => boolean;
  onToggleBookmark: (item: Omit<BookmarkItem, 'id' | 'savedAt'>) => void;
  onSearchRelated: (q: string) => void;
}

export function NewsResults({
  articles,
  overview,
  related = [],
  copy,
  isBookmarked,
  onToggleBookmark,
  onSearchRelated,
}: NewsResultsProps) {
  const [featured, ...rest] = articles;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-10 items-start animate-nova-in">
      <div className="min-w-0 space-y-6">
        {overview && (
          <section className="rounded-2xl border border-violet-500/20 bg-white/80 dark:bg-[#0B1328]/85 p-5">
            <h2 className="text-xs font-semibold text-violet-700 dark:text-purple-300 mb-2">
              {copy.aiOverview}
            </h2>
            <p className="text-sm sm:text-[15px] leading-7 text-ink" dir="auto">
              {overview}
            </p>
          </section>
        )}

        {featured && isSafeHttpUrl(featured.url) && (
          <article className="group rounded-2xl border border-hairline bg-surface p-6 transition-all duration-200 hover:border-violet-500/40">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-center gap-2.5 text-xs text-ink-muted min-w-0">
                <span
                  aria-hidden="true"
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-br text-[11px] font-semibold ${getDomainTint(
                    featured.domain
                  )}`}
                >
                  {getDomainInitial(featured.domain)}
                </span>
                <span className="font-semibold text-ink truncate">{featured.publisher}</span>
                {featured.date && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap shrink-0">{featured.date}</span>
                  </>
                )}
                {featured.topic && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-violet-600 dark:text-purple-300 whitespace-nowrap shrink-0">
                      {featured.topic}
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  onToggleBookmark({
                    title: featured.title,
                    url: featured.url,
                    domain: featured.domain,
                    snippet: featured.summary,
                    type: 'news',
                  })
                }
                aria-label={isBookmarked(featured.url) ? copy.savedPage : copy.savePage}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isBookmarked(featured.url)
                    ? 'text-violet-600 dark:text-purple-400 bg-violet-500/12'
                    : 'text-ink-muted hover:text-ink hover:bg-slate-500/10'
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${isBookmarked(featured.url) ? 'fill-current' : ''}`}
                />
              </button>
            </div>

            <a
              href={featured.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xl sm:text-2xl font-semibold leading-snug text-ink group-hover:text-link transition-colors mb-2.5"
              dir="auto"
            >
              {featured.title}
            </a>

            {featured.summary && (
              <p className="text-sm sm:text-[15px] leading-7 text-ink-secondary mb-4" dir="auto">
                {featured.summary}
              </p>
            )}

            <a
              href={featured.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-link hover:underline"
            >
              <span>{copy.openSite}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </article>
        )}

        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
          {rest.map((item) => {
            if (!isSafeHttpUrl(item.url)) return null;
            const saved = isBookmarked(item.url);
            return (
              <article key={item.id} className="group py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-ink-muted mb-1.5 min-w-0">
                    <span className="font-semibold text-ink truncate">{item.publisher}</span>
                    {item.date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap shrink-0">{item.date}</span>
                      </>
                    )}
                    {item.topic && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-ink-secondary whitespace-nowrap shrink-0">
                          {item.topic}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleBookmark({
                        title: item.title,
                        url: item.url,
                        domain: item.domain,
                        snippet: item.summary,
                        type: 'news',
                      })
                    }
                    aria-label={saved ? copy.savedPage : copy.savePage}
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
                  className="block text-lg font-semibold leading-snug text-ink group-hover:text-link transition-colors mb-1.5"
                  dir="auto"
                >
                  {item.title}
                </a>

                {item.summary && (
                  <p className="text-sm leading-6 text-ink-secondary max-w-3xl" dir="auto">
                    {item.summary}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {related.length > 0 && (
        <aside className="rounded-2xl border border-hairline bg-surface p-5 lg:sticky lg:top-36">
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
        </aside>
      )}
    </div>
  );
}
