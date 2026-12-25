export type SearchType = 'web' | 'images' | 'videos' | 'news';
export type Lang = 'fa' | 'en';
export type Theme = 'dark' | 'light';

export interface WebResult {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  siteName?: string;
  date?: string;
}

export interface ImageResult {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  sourceUrl: string;
  domain: string;
  width?: number;
  height?: number;
  license?: string;
  description?: string;
}

export interface VideoResult {
  id: string;
  title: string;
  url: string;
  domain: string;
  channel?: string;
  duration?: string;
  date?: string;
  snippet: string;
  thumbnailUrl?: string;
  youtubeId?: string;
  platform?: string;
}

export interface NewsResult {
  id: string;
  title: string;
  url: string;
  domain: string;
  publisher: string;
  date?: string;
  summary: string;
  topic?: string;
}

export interface CitationSource {
  title: string;
  url: string;
  domain: string;
}

export interface SearchResponse {
  query: string;
  type: SearchType;
  lang: Lang;
  elapsedMs: number;
  overview?: string;
  sources?: CitationSource[];
  related?: string[];
  web?: WebResult[];
  images?: ImageResult[];
  videos?: VideoResult[];
  news?: NewsResult[];
}

export interface HistoryItem {
  id: string;
  query: string;
  type: SearchType;
  timestamp: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  type: SearchType;
  thumbnailUrl?: string;
  savedAt: number;
}

export interface TrendingItem {
  query: string;
  category?: string;
}
