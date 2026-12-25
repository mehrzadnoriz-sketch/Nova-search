import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_TYPES = new Set(['web', 'images', 'videos', 'news']);
const VALID_LANGS = new Set(['fa', 'en']);

type SearchType = 'web' | 'images' | 'videos' | 'news';
type Lang = 'fa' | 'en';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const searchCache = new Map<string, CacheEntry<Record<string, unknown>>>();
const suggestCache = new Map<string, CacheEntry<string[]>>();
const trendingCache = new Map<string, CacheEntry<Array<{ query: string; category?: string }>>>();
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function checkRateLimit(ip: string, limit = 80, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getCache<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCache<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number) {
  if (map.size > 250) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function sanitizeQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 200);
}

function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function stripHtml(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function extractYouTubeId(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let id = '';
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        id = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        id = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        id = parsed.pathname.split('/')[2] || '';
      }
    } else if (host === 'youtu.be') {
      id = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
    }
    if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      return id;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function parseJsonFromText<T>(text: string): T | null {
  const cleaned = text.trim();
  if (!cleaned) return null;

  const tryParse = (candidate: string): T | null => {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      return null;
    }
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    const parsed = tryParse(fenced[1].trim());
    if (parsed) return parsed;
  }

  const startObj = cleaned.indexOf('{');
  const endObj = cleaned.lastIndexOf('}');
  if (startObj !== -1 && endObj > startObj) {
    const parsed = tryParse(cleaned.slice(startObj, endObj + 1));
    if (parsed) return parsed;
  }

  return null;
}

interface GroundedCitation {
  title: string;
  url: string;
  domain: string;
}

function extractCitations(steps: unknown): GroundedCitation[] {
  const seen = new Set<string>();
  const citations: GroundedCitation[] = [];
  if (!Array.isArray(steps)) return citations;

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: unknown[] };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as { type?: string; annotations?: unknown[] };
      if (b.type !== 'text' || !Array.isArray(b.annotations)) continue;
      for (const ann of b.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as { type?: string; url?: string; title?: string };
        if (a.type !== 'url_citation') continue;
        const validUrl = safeHttpUrl(a.url);
        if (!validUrl || seen.has(validUrl)) continue;
        seen.add(validUrl);
        const domain = extractDomain(validUrl);
        citations.push({
          url: validUrl,
          title: (a.title && a.title.trim()) || domain || validUrl,
          domain,
        });
      }
    }
  }
  return citations;
}

function makeId(prefix: string, urlOrText: string, idx: number): string {
  const clean = urlOrText.slice(0, 32).replace(/[^a-zA-Z0-9]/g, '');
  return `${prefix}-${idx}-${clean || 'item'}`;
}

function mapError(err: unknown, lang: Lang): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message:
        lang === 'fa'
          ? 'سرویس جست‌وجوی زنده در حال حاضر پیکربندی نشده است. لطفاً تنظیمات کلید API سرور را بررسی کنید.'
          : 'Live search service is not configured yet. Please check the server API key settings.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        lang === 'fa'
          ? 'محدودیت تعداد درخواست به سرویس جست‌وجو موقتاً تکمیل شده است. چند لحظه دیگر دوباره تلاش کنید.'
          : 'Search service quota is temporarily reached. Please try again in a moment.',
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      message:
        lang === 'fa'
          ? 'خطای احراز هویت با سرویس جست‌وجو. لطفاً کلید API را در تنظیمات بررسی کنید.'
          : 'Authentication failed with the search service. Please verify your API key in Settings.',
    };
  }
  return {
    status: 502,
    message:
      lang === 'fa'
        ? 'در دریافت نتایج زنده از اینترنت خطایی رخ داد. لطفاً اتصال را بررسی کرده و دوباره جست‌وجو کنید.'
        : 'Unable to fetch live internet results right now. Please try your search again.',
  };
}

async function fetchWikimediaImages(query: string, limit = 24) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrnamespace', '6');
  url.searchParams.set('gsrsearch', query);
  url.searchParams.set('gsrlimit', String(limit));
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|size|mime|extmetadata');
  url.searchParams.set('iiurlwidth', '640');
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NovaSearchWebApp/1.0 (https://commons.wikimedia.org)',
        Accept: 'application/json',
      },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              descriptionurl?: string;
              width?: number;
              height?: number;
              mime?: string;
              extmetadata?: {
                ImageDescription?: { value?: string };
                LicenseShortName?: { value?: string };
                ObjectName?: { value?: string };
              };
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages || {});
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const results: Array<{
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
    }> = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info || !info.mime || !allowedMimes.has(info.mime)) continue;
      if ((info.width ?? 0) < 250 || (info.height ?? 0) < 180) continue;

      const fullUrl = safeHttpUrl(info.url);
      const thumbUrl = safeHttpUrl(info.thumburl) || fullUrl;
      const sourceUrl = safeHttpUrl(info.descriptionurl) || fullUrl;
      if (!fullUrl || !thumbUrl || !sourceUrl) continue;

      const rawTitle =
        stripHtml(info.extmetadata?.ObjectName?.value) ||
        page.title.replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ');

      const description = stripHtml(info.extmetadata?.ImageDescription?.value).slice(0, 180);
      const license = stripHtml(info.extmetadata?.LicenseShortName?.value).slice(0, 48);

      results.push({
        id: `img-${page.pageid}`,
        title: rawTitle.slice(0, 110) || query,
        url: fullUrl,
        thumbnailUrl: thumbUrl,
        sourceUrl,
        domain: 'commons.wikimedia.org',
        width: info.width,
        height: info.height,
        license: license || undefined,
        description: description || undefined,
      });
    }
    return results;
  } finally {
    clearTimeout(timeout);
  }
}

async function translateToEnglishKeywords(query: string): Promise<string> {
  if (!process.env.GEMINI_API_KEY) return query;
  try {
    const res = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Translate this image search query into concise English search keywords (2-5 words). Return ONLY the keywords, nothing else: "${query}"`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const out = res.output_text?.trim().replace(/["'`]/g, '');
    return out && out.length <= 80 ? out : query;
  } catch {
    return query;
  }
}

async function runWebSearch(query: string, lang: Lang) {
  const isFa = lang === 'fa';
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Search the live web for: "${query}".
Respond strictly with a single valid JSON object (no markdown fences, no commentary outside JSON) with this exact structure:
{
  "overview": "A clear, accurate 2-4 sentence summary answering the user's query in ${isFa ? 'Persian (فارسی)' : 'English'}.",
  "results": [
    {
      "title": "Exact page title",
      "url": "https://actual-url-from-search",
      "siteName": "Website name",
      "snippet": "Informative 1-2 sentence description in ${isFa ? 'Persian (فارسی)' : 'English'}",
      "date": "Optional date if known"
    }
  ],
  "related": ["related query 1", "related query 2", "related query 3", "related query 4", "related query 5"]
}
Rules:
- Provide 8 to 10 high-relevance real websites from Google Search results.
- Include only real, verified http/https URLs found by search.
- Write overview, snippets, and related queries in ${isFa ? 'Persian (فارسی)' : 'English'}.
- Keep titles authentic to the source page.`,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const text = interaction.output_text || '';
  const citations = extractCitations(interaction.steps);
  const parsed = parseJsonFromText<{
    overview?: string;
    results?: Array<{
      title?: string;
      url?: string;
      siteName?: string;
      snippet?: string;
      date?: string;
    }>;
    related?: string[];
  }>(text);

  const webResults: Array<{
    id: string;
    title: string;
    url: string;
    domain: string;
    snippet: string;
    siteName?: string;
    date?: string;
  }> = [];
  const seenUrls = new Set<string>();

  if (Array.isArray(parsed?.results)) {
    for (const item of parsed.results) {
      const validUrl = safeHttpUrl(item.url);
      if (!validUrl || seenUrls.has(validUrl)) continue;
      seenUrls.add(validUrl);
      const domain = extractDomain(validUrl);
      webResults.push({
        id: makeId('web', validUrl, webResults.length),
        title: (item.title || domain || validUrl).trim().slice(0, 140),
        url: validUrl,
        domain,
        snippet: (item.snippet || '').trim().slice(0, 320),
        siteName: item.siteName?.trim().slice(0, 60) || domain,
        date: item.date?.trim().slice(0, 40) || undefined,
      });
    }
  }

  for (const cite of citations) {
    if (seenUrls.has(cite.url)) continue;
    seenUrls.add(cite.url);
    webResults.push({
      id: makeId('web', cite.url, webResults.length),
      title: cite.title.slice(0, 140),
      url: cite.url,
      domain: cite.domain,
      snippet: isFa
        ? `منبع تأییدشده از ${cite.domain} مرتبط با جست‌وجوی «${query}».`
        : `Grounded web source from ${cite.domain} relevant to "${query}".`,
      siteName: cite.domain,
    });
  }

  const overview =
    parsed?.overview?.trim() ||
    text
      .replace(/```(?:json)?[\s\S]*?```/gi, '')
      .trim()
      .slice(0, 650) ||
    undefined;

  const related = Array.isArray(parsed?.related)
    ? parsed.related
        .filter((r): r is string => typeof r === 'string' && r.trim().length > 1)
        .map((r) => r.trim().slice(0, 70))
        .slice(0, 6)
    : [];

  return {
    overview,
    sources: citations.slice(0, 8),
    web: webResults.slice(0, 14),
    related,
  };
}

async function runVideoSearch(query: string, lang: Lang) {
  const isFa = lang === 'fa';
  const platformHint = isFa ? 'YouTube, Aparat, Vimeo, TED' : 'YouTube, Vimeo, TED, Dailymotion';
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Search the live web for real videos matching: "${query}" (focus on ${platformHint}).
Respond strictly with a single valid JSON object (no markdown fences) with this exact structure:
{
  "videos": [
    {
      "title": "Exact video title",
      "url": "https://www.youtube.com/watch?v=... or real video page URL",
      "channel": "Channel or creator name",
      "duration": "Optional e.g. 12:34",
      "date": "Optional publish date",
      "platform": "YouTube / Aparat / Vimeo / etc.",
      "snippet": "Short 1-2 sentence description in ${isFa ? 'Persian (فارسی)' : 'English'}"
    }
  ],
  "related": ["related video query 1", "related video query 2", "related video query 3", "related video query 4"]
}
Rules:
- Return 8 to 10 real, verified video URLs returned by Google Search.
- Do not invent video IDs or URLs. Only include real URLs you found.
- Write snippets and related queries in ${isFa ? 'Persian (فارسی)' : 'English'}.`,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const citations = extractCitations(interaction.steps);
  const parsed = parseJsonFromText<{
    videos?: Array<{
      title?: string;
      url?: string;
      channel?: string;
      duration?: string;
      date?: string;
      platform?: string;
      snippet?: string;
    }>;
    related?: string[];
  }>(interaction.output_text || '');

  const videos: Array<{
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
  }> = [];
  const seen = new Set<string>();

  const pushVideo = (item: {
    title?: string;
    url?: string;
    channel?: string;
    duration?: string;
    date?: string;
    platform?: string;
    snippet?: string;
  }) => {
    const validUrl = safeHttpUrl(item.url);
    if (!validUrl || seen.has(validUrl)) return;
    seen.add(validUrl);
    const domain = extractDomain(validUrl);
    const youtubeId = extractYouTubeId(validUrl);
    const platform =
      item.platform?.trim() ||
      (youtubeId
        ? 'YouTube'
        : domain.includes('aparat')
          ? 'Aparat'
          : domain.includes('vimeo')
            ? 'Vimeo'
            : domain.includes('ted.com')
              ? 'TED'
              : domain);

    videos.push({
      id: makeId('vid', validUrl, videos.length),
      title: (item.title || domain).trim().slice(0, 140),
      url: validUrl,
      domain,
      channel: item.channel?.trim().slice(0, 70) || domain,
      duration: item.duration?.trim().slice(0, 20) || undefined,
      date: item.date?.trim().slice(0, 40) || undefined,
      snippet: (item.snippet || '').trim().slice(0, 240),
      thumbnailUrl: youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : undefined,
      youtubeId,
      platform,
    });
  };

  if (Array.isArray(parsed?.videos)) {
    for (const v of parsed.videos) pushVideo(v);
  }
  for (const cite of citations) {
    if (
      cite.url.includes('youtube.com') ||
      cite.url.includes('youtu.be') ||
      cite.url.includes('vimeo.com') ||
      cite.url.includes('aparat.com') ||
      cite.url.includes('ted.com') ||
      videos.length < 6
    ) {
      pushVideo({
        title: cite.title,
        url: cite.url,
        snippet: isFa
          ? `ویدئوی یافت‌شده در ${cite.domain}`
          : `Video source discovered on ${cite.domain}`,
      });
    }
  }

  return {
    videos: videos.slice(0, 12),
    sources: citations.slice(0, 8),
    related: Array.isArray(parsed?.related)
      ? parsed.related
          .filter((r): r is string => typeof r === 'string' && r.trim().length > 1)
          .slice(0, 5)
      : [],
  };
}

async function runNewsSearch(query: string, lang: Lang) {
  const isFa = lang === 'fa';
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Search Google for the latest real news articles about: "${query}".
Respond strictly with a single valid JSON object (no markdown fences) with this exact structure:
{
  "overview": "A concise 2-sentence news briefing in ${isFa ? 'Persian (فارسی)' : 'English'}.",
  "articles": [
    {
      "title": "Exact news headline",
      "url": "https://actual-news-article-url",
      "publisher": "News outlet name",
      "date": "Publish date or relative time",
      "topic": "Category (1-2 words, e.g. Technology, Economy, Science)",
      "summary": "Clear 2-sentence summary in ${isFa ? 'Persian (فارسی)' : 'English'}"
    }
  ],
  "related": ["related news topic 1", "related news topic 2", "related news topic 3", "related news topic 4"]
}
Rules:
- Return 8 to 10 real, verified news URLs from search results.
- Write overview, topic, summary, and related topics in ${isFa ? 'Persian (فارسی)' : 'English'}.`,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const citations = extractCitations(interaction.steps);
  const parsed = parseJsonFromText<{
    overview?: string;
    articles?: Array<{
      title?: string;
      url?: string;
      publisher?: string;
      date?: string;
      topic?: string;
      summary?: string;
    }>;
    related?: string[];
  }>(interaction.output_text || '');

  const news: Array<{
    id: string;
    title: string;
    url: string;
    domain: string;
    publisher: string;
    date?: string;
    summary: string;
    topic?: string;
  }> = [];
  const seen = new Set<string>();

  if (Array.isArray(parsed?.articles)) {
    for (const a of parsed.articles) {
      const validUrl = safeHttpUrl(a.url);
      if (!validUrl || seen.has(validUrl)) continue;
      seen.add(validUrl);
      const domain = extractDomain(validUrl);
      news.push({
        id: makeId('news', validUrl, news.length),
        title: (a.title || domain).trim().slice(0, 160),
        url: validUrl,
        domain,
        publisher: (a.publisher || domain).trim().slice(0, 60),
        date: a.date?.trim().slice(0, 48) || undefined,
        summary: (a.summary || '').trim().slice(0, 320),
        topic: a.topic?.trim().slice(0, 32) || undefined,
      });
    }
  }

  for (const cite of citations) {
    if (seen.has(cite.url)) continue;
    seen.add(cite.url);
    news.push({
      id: makeId('news', cite.url, news.length),
      title: cite.title.slice(0, 160),
      url: cite.url,
      domain: cite.domain,
      publisher: cite.domain,
      summary: isFa
        ? `گزارش خبری منتشرشده در ${cite.domain}.`
        : `News report published by ${cite.domain}.`,
    });
  }

  return {
    overview: parsed?.overview?.trim() || undefined,
    news: news.slice(0, 12),
    sources: citations.slice(0, 8),
    related: Array.isArray(parsed?.related)
      ? parsed.related
          .filter((r): r is string => typeof r === 'string' && r.trim().length > 1)
          .slice(0, 5)
      : [],
  };
}

async function runImageSearch(query: string, lang: Lang) {
  let images = await fetchWikimediaImages(query, 24);
  const containsPersian = /[\u0600-\u06FF]/.test(query);

  if (containsPersian && images.length < 10) {
    const engQuery = await translateToEnglishKeywords(query);
    if (engQuery && engQuery.toLowerCase() !== query.toLowerCase()) {
      const more = await fetchWikimediaImages(engQuery, 24);
      const seen = new Set(images.map((img) => img.url));
      for (const item of more) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          images.push(item);
        }
      }
    }
  }

  // Filter down to clean diverse set
  images = images.slice(0, 24);

  const related =
    lang === 'fa'
      ? [
          `${query} با کیفیت بالا`,
          `${query} معماری`,
          `${query} طبیعت`,
          `${query} تاریخ`,
        ]
      : [
          `${query} photography`,
          `${query} landscape`,
          `${query} architecture`,
          `${query} wallpaper`,
        ];

  return { images, related };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/suggest', async (req: Request, res: Response) => {
    const query = sanitizeQuery(req.query.q);
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang : 'fa';
    const lang: Lang = VALID_LANGS.has(rawLang) ? (rawLang as Lang) : 'fa';

    if (query.length < 1) {
      res.json({ suggestions: [] });
      return;
    }

    const cacheKey = `${lang}:${query.toLowerCase()}`;
    const cached = getCache(suggestCache, cacheKey);
    if (cached) {
      res.json({ suggestions: cached });
      return;
    }

    try {
      const host = lang === 'fa' ? 'fa.wikipedia.org' : 'en.wikipedia.org';
      const url = new URL(`https://${host}/w/api.php`);
      url.searchParams.set('action', 'opensearch');
      url.searchParams.set('search', query);
      url.searchParams.set('limit', '7');
      url.searchParams.set('namespace', '0');
      url.searchParams.set('format', 'json');
      url.searchParams.set('origin', '*');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const response = await fetch(url.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'NovaSearchWebApp/1.0' },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.json({ suggestions: [] });
        return;
      }

      const payload = (await response.json()) as [string, string[]];
      let suggestions = Array.isArray(payload?.[1])
        ? payload[1].filter((s) => typeof s === 'string' && s.trim().length > 0).slice(0, 7)
        : [];

      // If Persian query used Latin characters, query EN Wikipedia too
      if (suggestions.length < 3 && lang === 'fa' && /^[a-zA-Z0-9\s]+$/.test(query)) {
        const enUrl = new URL('https://en.wikipedia.org/w/api.php');
        enUrl.searchParams.set('action', 'opensearch');
        enUrl.searchParams.set('search', query);
        enUrl.searchParams.set('limit', '6');
        enUrl.searchParams.set('format', 'json');
        enUrl.searchParams.set('origin', '*');
        const enRes = await fetch(enUrl.toString(), {
          headers: { 'User-Agent': 'NovaSearchWebApp/1.0' },
        });
        if (enRes.ok) {
          const enData = (await enRes.json()) as [string, string[]];
          if (Array.isArray(enData?.[1])) {
            const seen = new Set(suggestions.map((s) => s.toLowerCase()));
            for (const s of enData[1]) {
              if (!seen.has(s.toLowerCase())) {
                seen.add(s.toLowerCase());
                suggestions.push(s);
              }
            }
          }
        }
      }

      suggestions = suggestions.slice(0, 7);
      setCache(suggestCache, cacheKey, suggestions, 10 * 60 * 1000);
      res.json({ suggestions });
    } catch {
      res.json({ suggestions: [] });
    }
  });

  app.get('/api/trending', async (req: Request, res: Response) => {
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang : 'fa';
    const lang: Lang = VALID_LANGS.has(rawLang) ? (rawLang as Lang) : 'fa';
    const cacheKey = `trending:${lang}`;
    const cached = getCache(trendingCache, cacheKey);
    if (cached) {
      res.json({ items: cached });
      return;
    }

    const fallbackItems =
      lang === 'fa'
        ? [
            { query: 'جدیدترین اخبار هوش مصنوعی', category: 'فناوری' },
            { query: 'تلسکوپ فضایی جیمز وب', category: 'علم و فضا' },
            { query: 'جاذبه‌های گردشگری ایران', category: 'سفر' },
            { query: 'آموزش برنامه‌نویسی پایتون', category: 'آموزش' },
            { query: 'بهترین گوشی‌های هوشمند سال', category: 'موبایل' },
            { query: 'اخبار فناوری و استارتاپ‌ها', category: 'کسب‌وکار' },
          ]
        : [
            { query: 'Latest AI breakthroughs', category: 'Technology' },
            { query: 'James Webb telescope discoveries', category: 'Space' },
            { query: 'Quantum computing news', category: 'Science' },
            { query: 'Modern web design trends', category: 'Design' },
            { query: 'Renewable energy innovations', category: 'Climate' },
            { query: 'Global tech headlines today', category: 'News' },
          ];

    if (!process.env.GEMINI_API_KEY) {
      res.json({ items: fallbackItems });
      return;
    }

    try {
      const isFa = lang === 'fa';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Provide 6 currently trending, interesting web search queries in ${isFa ? 'Persian (فارسی)' : 'English'} covering technology, science, world news, culture, and sports.
Return strictly a valid JSON object:
{
  "items": [
    { "query": "concise 2-5 word search query", "category": "1 word category" }
  ]
}`,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const parsed = parseJsonFromText<{
        items?: Array<{ query?: string; category?: string }>;
      }>(interaction.output_text || '');

      const items = Array.isArray(parsed?.items)
        ? parsed.items
            .filter((i) => typeof i?.query === 'string' && i.query.trim().length > 1)
            .map((i) => ({
              query: i.query!.trim().slice(0, 60),
              category: i.category?.trim().slice(0, 24),
            }))
            .slice(0, 6)
        : fallbackItems;

      const finalItems = items.length >= 4 ? items : fallbackItems;
      setCache(trendingCache, cacheKey, finalItems, 30 * 60 * 1000);
      res.json({ items: finalItems });
    } catch {
      res.json({ items: fallbackItems });
    }
  });

  app.get('/api/search', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before searching again.',
      });
      return;
    }

    const query = sanitizeQuery(req.query.q);
    const rawType = typeof req.query.type === 'string' ? req.query.type : 'web';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang : 'fa';
    const type: SearchType = VALID_TYPES.has(rawType) ? (rawType as SearchType) : 'web';
    const lang: Lang = VALID_LANGS.has(rawLang) ? (rawLang as Lang) : 'fa';

    if (!query) {
      res.status(400).json({
        error: lang === 'fa' ? 'لطفاً عبارتی برای جست‌وجو وارد کنید.' : 'Please enter a search query.',
      });
      return;
    }

    const cacheKey = `${type}:${lang}:${query.toLowerCase()}`;
    const cached = getCache<Record<string, unknown>>(searchCache, cacheKey);
    if (cached) {
      res.json({ ...cached, elapsedMs: 12 });
      return;
    }

    const startedAt = Date.now();
    try {
      let payload: Record<string, unknown>;
      if (type === 'images') {
        payload = await runImageSearch(query, lang);
      } else if (type === 'videos') {
        payload = await runVideoSearch(query, lang);
      } else if (type === 'news') {
        payload = await runNewsSearch(query, lang);
      } else {
        payload = await runWebSearch(query, lang);
      }

      const responseData = {
        query,
        type,
        lang,
        elapsedMs: Date.now() - startedAt,
        ...payload,
      };
      setCache(searchCache, cacheKey, responseData, 5 * 60 * 1000);
      res.json(responseData);
    } catch (err) {
      const mapped = mapError(err, lang);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOVA SEARCH server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
