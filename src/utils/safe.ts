import type { Lang } from '../types';

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getDisplayUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = decodeURIComponent(parsed.pathname).replace(/\/$/, '');
    if (!path) return host;
    const trimmed = path.length > 42 ? `${path.slice(0, 42)}…` : path;
    return `${host}${trimmed}`;
  } catch {
    return raw;
  }
}

export function getDomainInitial(domain: string): string {
  const clean = domain.replace(/^www\./, '').trim();
  return clean ? clean[0].toUpperCase() : 'N';
}

export function getDomainTint(domain: string): string {
  const palette = [
    'from-violet-600/25 to-indigo-600/25 text-violet-600 dark:text-violet-300',
    'from-indigo-600/25 to-blue-600/25 text-indigo-600 dark:text-indigo-300',
    'from-fuchsia-600/25 to-purple-600/25 text-fuchsia-600 dark:text-fuchsia-300',
    'from-purple-600/25 to-violet-600/25 text-purple-600 dark:text-purple-300',
    'from-blue-600/25 to-violet-600/25 text-blue-600 dark:text-blue-300',
  ];
  let hash = 0;
  for (let i = 0; i < domain.length; i += 1) {
    hash = (hash * 31 + domain.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

export function formatRelativeTime(timestamp: number, lang: Lang): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (lang === 'fa') {
    if (diffSec < 60) return 'همین الان';
    const min = Math.floor(diffSec / 60);
    if (min < 60) return `${min.toLocaleString('fa-IR')} دقیقه پیش`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr.toLocaleString('fa-IR')} ساعت پیش`;
    const days = Math.floor(hr / 24);
    return `${days.toLocaleString('fa-IR')} روز پیش`;
  }
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}

export function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}
