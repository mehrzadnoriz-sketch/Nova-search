import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Clock,
  Globe,
  Image as ImageIcon,
  Languages,
  Moon,
  Newspaper,
  RotateCw,
  Search,
  Sun,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import { COPY } from './i18n';
import type {
  BookmarkItem,
  HistoryItem,
  Lang,
  SearchResponse,
  SearchType,
  Theme,
  TrendingItem,
} from './types';
import { loadStorage, saveStorage } from './utils/safe';
import { NovaLogo } from './components/NovaLogo';
import { SearchBar } from './components/SearchBar';
import { WebResults } from './components/WebResults';
import { ImageResults } from './components/ImageResults';
import { VideoResults } from './components/VideoResults';
import { NewsResults } from './components/NewsResults';
import { LibraryDrawer } from './components/LibraryDrawer';
import { ResultSkeletons } from './components/ResultSkeletons';

const BACKDROP_SRC = '/src/assets/images/nova_cosmic_backdrop_1798205828077.jpg';

const STORAGE_THEME = 'nova_theme_v1';
const STORAGE_LANG = 'nova_lang_v1';
const STORAGE_HISTORY = 'nova_history_v1';
const STORAGE_BOOKMARKS = 'nova_bookmarks_v1';

const TAB_ITEMS: Array<{ id: SearchType; icon: typeof Globe }> = [
  { id: 'web', icon: Globe },
  { id: 'images', icon: ImageIcon },
  { id: 'videos', icon: Video },
  { id: 'news', icon: Newspaper },
];

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => loadStorage<Theme>(STORAGE_THEME, 'dark'));
  const [lang, setLang] = useState<Lang>(() => loadStorage<Lang>(STORAGE_LANG, 'fa'));
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    loadStorage<HistoryItem[]>(STORAGE_HISTORY, [])
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    loadStorage<BookmarkItem[]>(STORAGE_BOOKMARKS, [])
  );

  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchType, setSearchType] = useState<SearchType>('web');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trending, setTrending] = useState<TrendingItem[]>([]);
  const [drawerMode, setDrawerMode] = useState<'history' | 'bookmarks' | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  const copy = COPY[lang];
  const isResultsView = Boolean(activeQuery);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveStorage(STORAGE_THEME, theme);
  }, [theme]);

  // Sync direction & lang on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.title =
      lang === 'fa'
        ? 'NOVA SEARCH — موتور جست‌وجوی هوشمند'
        : 'NOVA SEARCH — Intelligent Web Search';
    saveStorage(STORAGE_LANG, lang);
  }, [lang]);

  useEffect(() => {
    saveStorage(STORAGE_HISTORY, history);
  }, [history]);

  useEffect(() => {
    saveStorage(STORAGE_BOOKMARKS, bookmarks);
  }, [bookmarks]);

  // Fetch trending queries when language changes
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/trending?lang=${lang}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: TrendingItem[] } | null) => {
        if (!cancelled && Array.isArray(data?.items)) {
          setTrending(data.items);
        }
      })
      .catch(() => {
        // Leave trending empty quietly if offline
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  // Focus search with '/' shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === '/' && !inEditable && !drawerMode) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerMode]);

  const executeSearch = useCallback(
    async (rawQuery: string, typeOverride?: SearchType, langOverride?: Lang) => {
      const cleaned = rawQuery.trim();
      if (!cleaned) return;
      const targetType = typeOverride ?? searchType;
      const targetLang = langOverride ?? lang;

      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      setQueryInput(cleaned);
      setActiveQuery(cleaned);
      setSearchType(targetType);
      setLoading(true);
      setError(null);

      // Update browser URL cleanly without reload
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set('q', cleaned);
        nextUrl.searchParams.set('type', targetType);
        window.history.replaceState({}, '', nextUrl.toString());
      } catch {
        // Ignore history restriction in sandboxed iframes
      }

      // Add to history (deduplicated, newest first, max 40)
      setHistory((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.query.toLowerCase() === cleaned.toLowerCase() &&
              item.type === targetType
            )
        );
        return [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            query: cleaned,
            type: targetType,
            timestamp: Date.now(),
          },
          ...filtered,
        ].slice(0, 40);
      });

      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(cleaned)}&type=${targetType}&lang=${targetLang}`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as SearchResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || copy.noResultsDesc);
        }
        setResults(data);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : copy.noResultsDesc);
        setResults(null);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [lang, searchType, copy.noResultsDesc]
  );

  // Restore search query from URL on initial mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q')?.trim();
      const t = params.get('type') as SearchType | null;
      const validType: SearchType =
        t && ['web', 'images', 'videos', 'news'].includes(t) ? t : 'web';
      if (q) {
        executeSearch(q, validType);
      }
    } catch {
      // Ignore invalid URL
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goHome = () => {
    searchAbortRef.current?.abort();
    setActiveQuery('');
    setQueryInput('');
    setResults(null);
    setError(null);
    setLoading(false);
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('q');
      nextUrl.searchParams.delete('type');
      window.history.replaceState({}, '', nextUrl.toString());
    } catch {
      // Ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleBookmark = useCallback(
    (item: Omit<BookmarkItem, 'id' | 'savedAt'>) => {
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.url === item.url);
        if (exists) {
          return prev.filter((b) => b.url !== item.url);
        }
        return [
          {
            ...item,
            id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            savedAt: Date.now(),
          },
          ...prev,
        ].slice(0, 100);
      });
    },
    []
  );

  const isBookmarked = useCallback(
    (url: string) => bookmarks.some((b) => b.url === url),
    [bookmarks]
  );

  const handleLangSwitch = () => {
    const next: Lang = lang === 'fa' ? 'en' : 'fa';
    setLang(next);
    if (activeQuery) {
      executeSearch(activeQuery, searchType, next);
    }
  };

  const resultCount = results
    ? searchType === 'images'
      ? results.images?.length ?? 0
      : searchType === 'videos'
        ? results.videos?.length ?? 0
        : searchType === 'news'
          ? results.news?.length ?? 0
          : results.web?.length ?? 0
    : 0;

  const loadingLabel =
    searchType === 'images'
      ? copy.loadingImages
      : searchType === 'videos'
        ? copy.loadingVideos
        : searchType === 'news'
          ? copy.loadingNews
          : copy.loadingWeb;

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-canvas text-ink">
      {/* Cosmic Ambient Backdrop (Homepage) */}
      {!isResultsView && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={BACKDROP_SRC}
            alt=""
            className="hidden dark:block h-full w-full object-cover opacity-55 scale-105"
          />
          <div className="hidden dark:block absolute inset-0 bg-gradient-to-b from-[#04060D]/55 via-[#04060D]/35 to-[#04060D]" />
          <div className="hidden dark:block absolute top-[26%] left-1/2 -translate-x-1/2 h-[34rem] w-[54rem] rounded-full bg-purple-600/16 blur-[130px]" />
          <div className="dark:hidden absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(124,58,237,0.12),transparent_70%)]" />
          <div className="dark:hidden absolute top-[30%] left-1/2 -translate-x-1/2 h-[28rem] w-[48rem] rounded-full bg-indigo-400/12 blur-[120px]" />
        </div>
      )}

      {/* Top Navigation */}
      {!isResultsView ? (
        <header className="relative z-20 flex items-center justify-end gap-2 px-5 sm:px-8 py-4">
          <button
            type="button"
            onClick={() => setDrawerMode('history')}
            className="inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-slate-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Clock className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.history}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerMode('bookmarks')}
            className="inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-slate-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bookmark className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.bookmarks}</span>
            {bookmarks.length > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-violet-600 dark:text-purple-300">
                {bookmarks.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleLangSwitch}
            aria-label={copy.langSwitch}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-surface/70 px-3 text-xs font-medium text-ink hover:border-violet-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-violet-500 dark:text-purple-400" />
            <span>{copy.langSwitch}</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? copy.themeLight : copy.themeDark}
            title={theme === 'dark' ? copy.themeLight : copy.themeDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface/70 text-ink hover:border-violet-500/40 transition-colors shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
        </header>
      ) : (
        <header className="sticky top-0 z-30 border-b border-hairline bg-white/88 dark:bg-[#050914]/88 backdrop-blur-xl">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-3 pb-2.5 flex items-center gap-4">
            <div className="shrink-0 hidden sm:block">
              <NovaLogo size="compact" onClick={goHome} />
            </div>

            <div className="flex-1 min-w-0">
              <SearchBar
                variant="header"
                value={queryInput}
                onChange={setQueryInput}
                onSubmit={(q) => executeSearch(q, searchType)}
                lang={lang}
                copy={copy}
                history={history}
                inputRef={searchInputRef}
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerMode('history')}
                aria-label={copy.history}
                title={copy.history}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:text-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
              >
                <Clock className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDrawerMode('bookmarks')}
                aria-label={copy.bookmarks}
                title={copy.bookmarks}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:text-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
              >
                <Bookmark className="h-4 w-4" />
                {bookmarks.length > 0 && (
                  <span className="absolute top-1.5 end-1.5 h-1.5 w-1.5 rounded-full bg-violet-500 dark:bg-purple-400" />
                )}
              </button>
              <button
                type="button"
                onClick={handleLangSwitch}
                className="hidden sm:inline-flex h-9 items-center rounded-full border border-hairline px-3 text-xs font-medium text-ink hover:border-violet-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.langSwitch}
              </button>
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? copy.themeLight : copy.themeDark}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-ink hover:border-violet-500/40 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-300" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-600" />
                )}
              </button>
            </div>
          </div>

          <nav className="mx-auto max-w-7xl px-4 sm:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={goHome}
              className="sm:hidden text-xs font-bold font-display-nova text-violet-600 dark:text-purple-300 px-2 py-2.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              NOVA
            </button>
            {TAB_ITEMS.map(({ id, icon: Icon }) => {
              const active = searchType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id !== searchType) {
                      executeSearch(activeQuery, id);
                    }
                  }}
                  className={`relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-violet-700 dark:text-purple-300'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{copy.tabs[id]}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-violet-600 via-purple-400 to-indigo-500 shadow-[0_0_12px_rgba(168,85,247,0.8)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </header>
      )}

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col">
        {!isResultsView ? (
          <div className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 pt-6 pb-16">
            <div className="w-full max-w-4xl mx-auto text-center">
              <div className="mb-8 sm:mb-10 animate-nova-in">
                <NovaLogo size="hero" />
                <p className="mt-4 text-sm sm:text-base text-ink-secondary max-w-xl mx-auto">
                  {copy.brandTagline}
                </p>
              </div>

              <div className="mb-10 sm:mb-12 animate-nova-delay-1 relative z-20">
                <SearchBar
                  variant="hero"
                  value={queryInput}
                  onChange={setQueryInput}
                  onSubmit={(q) => executeSearch(q, 'web')}
                  lang={lang}
                  copy={copy}
                  history={history}
                  autoFocus
                  inputRef={searchInputRef}
                />
              </div>

              {/* Trending Searches */}
              {trending.length > 0 && (
                <section className="max-w-3xl mx-auto text-start animate-nova-delay-2">
                  <div className="flex items-center justify-between gap-4 mb-3.5 px-1">
                    <h2 className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-ink-secondary">
                      <TrendingUp className="h-4 w-4 text-violet-500 dark:text-purple-400" />
                      <span>{copy.trendingTitle}</span>
                    </h2>
                    <span className="text-xs text-ink-muted hidden sm:inline">
                      {copy.shortcutHint}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {trending.map((item) => (
                      <button
                        key={item.query}
                        type="button"
                        onClick={() => executeSearch(item.query, 'web')}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-white/75 dark:bg-[#0A1124]/65 backdrop-blur-md px-4 py-3 text-start transition-all duration-200 hover:border-violet-500/45 hover:bg-white dark:hover:bg-[#101A36] hover:-translate-y-0.5 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p
                            className="text-sm font-medium text-ink group-hover:text-violet-700 dark:group-hover:text-purple-200 truncate transition-colors"
                            dir="auto"
                          >
                            {item.query}
                          </p>
                          {item.category && (
                            <p className="text-[11px] text-ink-muted mt-0.5 truncate">
                              {item.category}
                            </p>
                          )}
                        </div>
                        <Search className="h-3.5 w-3.5 shrink-0 text-ink-muted opacity-50 group-hover:opacity-100 group-hover:text-violet-500 dark:group-hover:text-purple-300 transition-all" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent Searches Quick Strip */}
              {history.length > 0 && (
                <section className="max-w-3xl mx-auto mt-8 text-start animate-nova-delay-2">
                  <div className="flex items-center justify-between gap-4 mb-3 px-1">
                    <h2 className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-ink-secondary">
                      <Clock className="h-4 w-4 text-ink-muted" />
                      <span>{copy.recentTitle}</span>
                    </h2>
                    <div className="flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() => setDrawerMode('history')}
                        className="text-link hover:underline font-medium cursor-pointer"
                      >
                        {copy.viewAllHistory}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistory([])}
                        className="inline-flex items-center gap-1 text-ink-muted hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{copy.clearHistory}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {history.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => executeSearch(item.query, item.type)}
                        className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface/65 px-3.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink hover:border-violet-500/40 transition-colors cursor-pointer max-w-full"
                      >
                        <span className="truncate max-w-[200px]" dir="auto">
                          {item.query}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
            {!loading && !error && results && (
              <div className="mb-5 flex items-center justify-between gap-4 text-xs text-ink-muted tabular-nums">
                <p>{copy.resultsCount(resultCount, results.elapsedMs)}</p>
              </div>
            )}

            {loading && <ResultSkeletons type={searchType} label={loadingLabel} />}

            {!loading && error && (
              <div className="mx-auto max-w-lg rounded-2xl border border-rose-500/25 bg-rose-500/8 p-8 text-center animate-nova-in">
                <AlertCircle className="mx-auto h-9 w-9 text-rose-500 dark:text-rose-400 mb-3" />
                <p className="text-sm sm:text-base font-medium text-ink mb-5 leading-relaxed">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => executeSearch(activeQuery, searchType)}
                  className="nova-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium cursor-pointer"
                >
                  <RotateCw className="h-4 w-4" />
                  <span>{copy.retry}</span>
                </button>
              </div>
            )}

            {!loading && !error && results && resultCount === 0 && (
              <div className="mx-auto max-w-md py-16 text-center animate-nova-in">
                <Search className="mx-auto h-10 w-10 text-ink-muted opacity-40 mb-4" />
                <h2 className="text-lg font-semibold text-ink mb-2">{copy.noResultsTitle}</h2>
                <p className="text-sm text-ink-secondary leading-relaxed">{copy.noResultsDesc}</p>
              </div>
            )}

            {!loading && !error && results && resultCount > 0 && (
              <>
                {searchType === 'web' && (
                  <WebResults
                    results={results.web || []}
                    overview={results.overview}
                    sources={results.sources}
                    related={results.related}
                    copy={copy}
                    isBookmarked={isBookmarked}
                    onToggleBookmark={handleToggleBookmark}
                    onSearchRelated={(q) => executeSearch(q, 'web')}
                  />
                )}
                {searchType === 'images' && (
                  <ImageResults
                    images={results.images || []}
                    related={results.related}
                    copy={copy}
                    isBookmarked={isBookmarked}
                    onToggleBookmark={handleToggleBookmark}
                    onSearchRelated={(q) => executeSearch(q, 'images')}
                  />
                )}
                {searchType === 'videos' && (
                  <VideoResults
                    videos={results.videos || []}
                    related={results.related}
                    copy={copy}
                    isBookmarked={isBookmarked}
                    onToggleBookmark={handleToggleBookmark}
                    onSearchRelated={(q) => executeSearch(q, 'videos')}
                  />
                )}
                {searchType === 'news' && (
                  <NewsResults
                    articles={results.news || []}
                    overview={results.overview}
                    related={results.related}
                    copy={copy}
                    isBookmarked={isBookmarked}
                    onToggleBookmark={handleToggleBookmark}
                    onSearchRelated={(q) => executeSearch(q, 'news')}
                  />
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-hairline px-6 py-4 text-center text-xs text-ink-muted">
        <p>{copy.footerNote}</p>
      </footer>

      {/* History & Bookmarks Drawer */}
      <LibraryDrawer
        mode={drawerMode}
        onClose={() => setDrawerMode(null)}
        lang={lang}
        copy={copy}
        history={history}
        bookmarks={bookmarks}
        onRunSearch={(q, type) => executeSearch(q, type ?? searchType)}
        onDeleteHistoryItem={(id) =>
          setHistory((prev) => prev.filter((item) => item.id !== id))
        }
        onClearHistory={() => setHistory([])}
        onRemoveBookmark={(url) =>
          setBookmarks((prev) => prev.filter((b) => b.url !== url))
        }
        onClearBookmarks={() => setBookmarks([])}
      />
    </div>
  );
}
