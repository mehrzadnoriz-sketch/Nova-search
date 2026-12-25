import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Mic, Search, X, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import type { CopyDict } from '../i18n';
import type { HistoryItem, Lang } from '../types';
import { VoiceOverlay } from './VoiceOverlay';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    isFinal: boolean;
    [index: number]: { transcript: string };
  }>;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

interface SearchBarProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: (query: string) => void;
  lang: Lang;
  copy: CopyDict;
  history: HistoryItem[];
  variant?: 'hero' | 'header';
  autoFocus?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

interface SuggestionEntry {
  text: string;
  source: 'history' | 'web';
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  lang,
  copy,
  history,
  variant = 'hero',
  autoFocus = false,
  inputRef: externalRef,
}: SearchBarProps) {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const inputRef = externalRef ?? internalRef;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [focused, setFocused] = useState(false);
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const isHero = variant === 'hero';
  const ArrowIcon = lang === 'fa' ? ArrowUpLeft : ArrowUpRight;

  // Fetch live autocomplete suggestions from Wikipedia OpenSearch via backend
  useEffect(() => {
    const trimmed = value.trim();
    if (!focused || trimmed.length < 1) {
      setLiveSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/suggest?q=${encodeURIComponent(trimmed)}&lang=${lang}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: string[] };
        if (Array.isArray(data.suggestions)) {
          setLiveSuggestions(data.suggestions);
        }
      } catch {
        // Silently ignore aborted or transient suggestion failures
      }
    }, 160);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, lang, focused]);

  const combinedSuggestions = useMemo<SuggestionEntry[]>(() => {
    const trimmed = value.trim().toLowerCase();
    const entries: SuggestionEntry[] = [];
    const seen = new Set<string>();

    const matchingHistory = trimmed
      ? history.filter((h) => h.query.toLowerCase().includes(trimmed))
      : history;

    for (const h of matchingHistory.slice(0, trimmed ? 3 : 5)) {
      const key = h.query.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ text: h.query, source: 'history' });
    }

    if (trimmed) {
      for (const s of liveSuggestions) {
        const key = s.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        entries.push({ text: s, source: 'web' });
      }
    }

    return entries.slice(0, 8);
  }, [value, history, liveSuggestions]);

  const showDropdown = focused && combinedSuggestions.length > 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [combinedSuggestions.length, value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const triggerSearch = (q: string) => {
    const cleaned = q.trim();
    if (!cleaned) return;
    setFocused(false);
    onChange(cleaned);
    onSubmit(cleaned);
    inputRef.current?.blur();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && combinedSuggestions[activeIndex]) {
      triggerSearch(combinedSuggestions[activeIndex].text);
    } else {
      triggerSearch(value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % combinedSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? combinedSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setFocused(false);
      setActiveIndex(-1);
    }
  };

  const stopVoice = () => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore cleanup errors
    }
    recognitionRef.current = null;
    setVoiceOpen(false);
    setVoiceTranscript('');
    setVoiceError(null);
  };

  const startVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    setVoiceOpen(true);
    setVoiceTranscript('');
    setVoiceError(null);

    if (!SpeechRecognitionCtor) {
      setVoiceError(copy.voiceUnsupported);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = lang === 'fa' ? 'fa-IR' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      let latestText = '';
      let hadError = false;
      recognition.onresult = (event) => {
        let assembled = '';
        for (let i = 0; i < event.results.length; i += 1) {
          assembled += event.results[i][0]?.transcript || '';
        }
        latestText = assembled.trim();
        setVoiceTranscript(latestText);
        if (event.results[event.results.length - 1]?.isFinal && latestText) {
          onChange(latestText);
          setVoiceOpen(false);
          recognitionRef.current = null;
          onSubmit(latestText);
        }
      };

      recognition.onerror = () => {
        hadError = true;
        setVoiceError(copy.voiceError);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (latestText && !hadError) {
          onChange(latestText);
          setVoiceOpen(false);
          onSubmit(latestText);
        }
      };

      recognition.start();
    } catch {
      setVoiceError(copy.voiceError);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${isHero ? 'max-w-3xl mx-auto' : 'max-w-2xl'}`}>
      <form
        onSubmit={handleFormSubmit}
        role="search"
        className={`nova-search-shell relative flex items-center gap-2 rounded-full ${
          isHero ? 'h-15 sm:h-17 ps-5 sm:ps-6 pe-2 sm:pe-2.5' : 'h-12 ps-4 pe-1.5'
        }`}
      >
        <Search
          className={`shrink-0 text-violet-500 dark:text-purple-400 ${
            isHero ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-4 w-4'
          }`}
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (!focused) setFocused(true);
          }}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          autoFocus={autoFocus}
          dir="auto"
          autoComplete="off"
          spellCheck={false}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchPlaceholder}
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          className={`flex-1 min-w-0 bg-transparent text-ink placeholder:text-ink-muted focus:outline-none ${
            isHero ? 'text-base sm:text-lg py-3' : 'text-sm sm:text-base py-2'
          }`}
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setLiveSuggestions([]);
              inputRef.current?.focus();
            }}
            aria-label={copy.clearInput}
            title={copy.clearInput}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={startVoice}
          aria-label={copy.voiceSearch}
          title={copy.voiceSearch}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:text-violet-600 dark:hover:text-purple-300 hover:bg-violet-500/10 transition-colors cursor-pointer"
        >
          <Mic className={isHero ? 'h-5 w-5' : 'h-4 w-4'} />
        </button>

        <button
          type="submit"
          className={`nova-btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap cursor-pointer ${
            isHero
              ? 'h-11 sm:h-12 px-5 sm:px-7 text-sm sm:text-base'
              : 'h-9 px-4 sm:px-5 text-xs sm:text-sm'
          }`}
        >
          <span>{copy.searchButton}</span>
        </button>
      </form>

      {showDropdown && (
        <div
          role="listbox"
          className="nova-glass-panel absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl shadow-2xl shadow-slate-950/20 dark:shadow-black/60 animate-nova-in"
        >
          <ul className="py-1.5 divide-y divide-slate-200/40 dark:divide-white/[0.04]">
            {combinedSuggestions.map((entry, idx) => {
              const isActive = idx === activeIndex;
              return (
                <li key={`${entry.source}-${entry.text}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      triggerSearch(entry.text);
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-violet-500/12 text-ink dark:bg-purple-500/18'
                        : 'text-ink-secondary hover:bg-slate-500/6 hover:text-ink'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {entry.source === 'history' ? (
                        <Clock className="h-4 w-4 shrink-0 text-violet-500/80 dark:text-purple-400/80" />
                      ) : (
                        <Search className="h-4 w-4 shrink-0 text-ink-muted" />
                      )}
                      <span className="truncate font-medium text-ink" dir="auto">
                        {entry.text}
                      </span>
                    </span>
                    <ArrowIcon className="h-4 w-4 shrink-0 text-ink-muted opacity-70" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <VoiceOverlay
        open={voiceOpen}
        transcript={voiceTranscript}
        error={voiceError}
        copy={copy}
        onCancel={stopVoice}
      />
    </div>
  );
}
