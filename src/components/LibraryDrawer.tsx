import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Clock, ExternalLink, Search, Trash2, X } from 'lucide-react';
import type { CopyDict } from '../i18n';
import type { BookmarkItem, HistoryItem, Lang, SearchType } from '../types';
import { formatRelativeTime, isSafeHttpUrl } from '../utils/safe';

interface LibraryDrawerProps {
  mode: 'history' | 'bookmarks' | null;
  onClose: () => void;
  lang: Lang;
  copy: CopyDict;
  history: HistoryItem[];
  bookmarks: BookmarkItem[];
  onRunSearch: (query: string, type?: SearchType) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onRemoveBookmark: (url: string) => void;
  onClearBookmarks: () => void;
}

export function LibraryDrawer({
  mode,
  onClose,
  lang,
  copy,
  history,
  bookmarks,
  onRunSearch,
  onDeleteHistoryItem,
  onClearHistory,
  onRemoveBookmark,
  onClearBookmarks,
}: LibraryDrawerProps) {
  const [filterText, setFilterText] = useState('');
  const [bookmarkFilter, setBookmarkFilter] = useState<'all' | SearchType>('all');
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    setConfirmingClear(false);
    setFilterText('');
    setBookmarkFilter('all');
  }, [mode]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  const filteredHistory = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return history;
    return history.filter((item) => item.query.toLowerCase().includes(q));
  }, [history, filterText]);

  const filteredBookmarks = useMemo(() => {
    return bookmarks.filter((b) =>
      bookmarkFilter === 'all' ? true : b.type === bookmarkFilter
    );
  }, [bookmarks, bookmarkFilter]);

  if (!mode) return null;

  const isHistory = mode === 'history';
  const hasItems = isHistory ? history.length > 0 : bookmarks.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm animate-nova-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isHistory ? copy.history : copy.bookmarks}
    >
      <aside
        className="nova-glass-panel flex h-full w-full max-w-md flex-col shadow-2xl border-s border-hairline"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-hairline">
          <div className="flex items-center gap-2.5">
            {isHistory ? (
              <Clock className="h-5 w-5 text-violet-500 dark:text-purple-400" />
            ) : (
              <Bookmark className="h-5 w-5 text-violet-500 dark:text-purple-400" />
            )}
            <h2 className="text-lg font-semibold text-ink">
              {isHistory ? copy.history : copy.bookmarks}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:text-ink bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-3.5 border-b border-hairline space-y-3">
          {isHistory ? (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={copy.filterHistoryPlaceholder}
                className="w-full rounded-xl border border-hairline bg-surface ps-10 pe-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-violet-500/50 focus:outline-none transition-colors"
              />
            </div>
          ) : (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-subtle overflow-x-auto">
              {(['all', 'web', 'images', 'videos', 'news'] as const).map((tab) => {
                const active = bookmarkFilter === tab;
                const label = tab === 'all' ? copy.allCategories : copy.tabs[tab];
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setBookmarkFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-surface text-ink shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {hasItems && (
            <div className="flex items-center justify-between gap-3">
              {confirmingClear ? (
                <div className="flex w-full items-center justify-between gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-xs">
                  <span className="text-rose-600 dark:text-rose-300 font-medium">
                    {copy.confirmClearHistory}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isHistory) onClearHistory();
                        else onClearBookmarks();
                        setConfirmingClear(false);
                      }}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-white font-medium hover:bg-rose-500 transition-colors cursor-pointer"
                    >
                      {copy.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(false)}
                      className="rounded-lg px-2 py-1 text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      {copy.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingClear(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-500 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isHistory ? copy.clearHistory : copy.clearAll}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isHistory ? (
            filteredHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Clock className="h-10 w-10 text-ink-muted opacity-40 mb-3" />
                <p className="text-sm font-medium text-ink mb-1">{copy.emptyHistoryTitle}</p>
                <p className="text-xs text-ink-muted max-w-[240px] leading-relaxed">
                  {copy.emptyHistoryDesc}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                {filteredHistory.map((item) => (
                  <li
                    key={item.id}
                    className="group flex items-center justify-between gap-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onRunSearch(item.query, item.type);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <p
                        className="text-sm font-medium text-ink group-hover:text-link truncate transition-colors"
                        dir="auto"
                      >
                        {item.query}
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        {copy.tabs[item.type]} · {formatRelativeTime(item.timestamp, lang)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryItem(item.id)}
                      aria-label={copy.removeItem}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : filteredBookmarks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Bookmark className="h-10 w-10 text-ink-muted opacity-40 mb-3" />
              <p className="text-sm font-medium text-ink mb-1">{copy.emptyBookmarksTitle}</p>
              <p className="text-xs text-ink-muted max-w-[260px] leading-relaxed">
                {copy.emptyBookmarksDesc}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
              {filteredBookmarks.map((b) =>
                isSafeHttpUrl(b.url) ? (
                  <li key={b.id} className="group py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink group-hover:text-link transition-colors line-clamp-2"
                        dir="auto"
                      >
                        <span>{b.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                      </a>
                      {b.snippet && (
                        <p className="text-xs text-ink-secondary line-clamp-2 mt-1" dir="auto">
                          {b.snippet}
                        </p>
                      )}
                      <p className="text-[11px] text-ink-muted mt-1.5 font-mono truncate" dir="ltr">
                        {copy.tabs[b.type]} · {b.domain}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(b.url)}
                      aria-label={copy.removeItem}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ) : null
              )}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
