import type { Lang, SearchType } from './types';

export interface CopyDict {
  brandTagline: string;
  searchPlaceholder: string;
  searchButton: string;
  clearInput: string;
  voiceSearch: string;
  voiceListening: string;
  voiceHint: string;
  voiceCancel: string;
  voiceUnsupported: string;
  voiceError: string;
  trendingTitle: string;
  recentTitle: string;
  savedTitle: string;
  history: string;
  bookmarks: string;
  themeDark: string;
  themeLight: string;
  langSwitch: string;
  tabs: Record<SearchType, string>;
  aiOverview: string;
  showLess: string;
  showMore: string;
  sourcesLabel: string;
  relatedSearches: string;
  resultsCount: (count: number, ms: number) => string;
  savePage: string;
  savedPage: string;
  openSite: string;
  openImageSource: string;
  watchVideo: string;
  close: string;
  retry: string;
  noResultsTitle: string;
  noResultsDesc: string;
  clearHistory: string;
  confirmClearHistory: string;
  confirm: string;
  cancel: string;
  clearAll: string;
  emptyHistoryTitle: string;
  emptyHistoryDesc: string;
  emptyBookmarksTitle: string;
  emptyBookmarksDesc: string;
  filterHistoryPlaceholder: string;
  allCategories: string;
  footerNote: string;
  shortcutHint: string;
  dimensions: string;
  license: string;
  loadingWeb: string;
  loadingImages: string;
  loadingVideos: string;
  loadingNews: string;
  removeItem: string;
  viewAllHistory: string;
  viewAllSaved: string;
  suggestionsLabel: string;
  historyMatchLabel: string;
  backHome: string;
}

export const COPY: Record<Lang, CopyDict> = {
  fa: {
    brandTagline: 'جست‌وجوی هوشمند، سریع و عمیق در سراسر وب',
    searchPlaceholder: 'در سراسر اینترنت جست‌وجو کنید...',
    searchButton: 'جست‌وجو',
    clearInput: 'پاک کردن متن',
    voiceSearch: 'جست‌وجوی صوتی',
    voiceListening: 'در حال گوش دادن...',
    voiceHint: 'عبارت مورد نظر خود را به فارسی یا انگلیسی بگویید',
    voiceCancel: 'لغو',
    voiceUnsupported: 'مرورگر شما از جست‌وجوی صوتی پشتیبانی نمی‌کند.',
    voiceError: 'دسترسی به میکروفون یا تشخیص صدا ناموفق بود.',
    trendingTitle: 'جست‌وجوهای محبوب',
    recentTitle: 'تاریخچه اخیر',
    savedTitle: 'صفحات ذخیره‌شده',
    history: 'تاریخچه',
    bookmarks: 'ذخیره‌شده‌ها',
    themeDark: 'حالت تیره',
    themeLight: 'حالت روشن',
    langSwitch: 'EN',
    tabs: {
      web: 'وب',
      images: 'تصاویر',
      videos: 'ویدئوها',
      news: 'اخبار',
    },
    aiOverview: 'خلاصه هوشمند نتایج',
    showLess: 'نمایش کمتر',
    showMore: 'ادامه مطلب',
    sourcesLabel: 'منابع تأییدشده',
    relatedSearches: 'جست‌وجوهای مرتبط',
    resultsCount: (count, ms) =>
      `${count.toLocaleString('fa-IR')} نتیجه در ${(ms / 1000).toFixed(2)} ثانیه`,
    savePage: 'ذخیره در علاقه‌مندی‌ها',
    savedPage: 'ذخیره‌شده',
    openSite: 'باز کردن سایت',
    openImageSource: 'مشاهده منبع اصلی',
    watchVideo: 'تماشای ویدئو',
    close: 'بستن',
    retry: 'تلاش مجدد',
    noResultsTitle: 'نتیجه‌ای یافت نشد',
    noResultsDesc: 'عبارت دیگری را امتحان کنید یا کلمات کلیدی را کوتاه‌تر بنویسید.',
    clearHistory: 'پاک کردن تاریخچه',
    confirmClearHistory: 'آیا از پاک کردن کامل تاریخچه مطمئن هستید؟',
    confirm: 'بله، پاک کن',
    cancel: 'انصراف',
    clearAll: 'پاک کردن همه',
    emptyHistoryTitle: 'تاریخچه جست‌وجو خالی است',
    emptyHistoryDesc: 'جست‌وجوهای انجام‌شده شما برای دسترسی سریع‌تر اینجا نمایش داده می‌شوند.',
    emptyBookmarksTitle: 'صفحه‌ای ذخیره نشده است',
    emptyBookmarksDesc: 'روی آیکون نشانک در کنار هر نتیجه کلیک کنید تا در علاقه‌مندی‌ها ذخیره شود.',
    filterHistoryPlaceholder: 'جست‌وجو در تاریخچه...',
    allCategories: 'همه',
    footerNote: 'NOVA SEARCH — موتور جست‌وجوی نسل جدید با نتایج زنده اینترنت',
    shortcutHint: 'کلید / برای تمرکز سریع',
    dimensions: 'ابعاد',
    license: 'مجوز',
    loadingWeb: 'در حال جست‌وجوی زنده در وب...',
    loadingImages: 'در حال دریافت تصاویر باکیفیت...',
    loadingVideos: 'در حال یافتن ویدئوهای مرتبط...',
    loadingNews: 'در حال گردآوری تازه‌ترین اخبار...',
    removeItem: 'حذف',
    viewAllHistory: 'مشاهده همه',
    viewAllSaved: 'مدیریت ذخیره‌شده‌ها',
    suggestionsLabel: 'پیشنهادهای جست‌وجو',
    historyMatchLabel: 'از تاریخچه شما',
    backHome: 'صفحه اصلی',
  },
  en: {
    brandTagline: 'Intelligent, fast, and deep discovery across the live web',
    searchPlaceholder: 'Search across the entire web...',
    searchButton: 'Search',
    clearInput: 'Clear query',
    voiceSearch: 'Voice search',
    voiceListening: 'Listening...',
    voiceHint: 'Speak your query clearly in English or Persian',
    voiceCancel: 'Cancel',
    voiceUnsupported: 'Voice search is not supported in this browser.',
    voiceError: 'Could not access the microphone or recognize speech.',
    trendingTitle: 'Trending Searches',
    recentTitle: 'Recent History',
    savedTitle: 'Saved Favorites',
    history: 'History',
    bookmarks: 'Saved',
    themeDark: 'Dark mode',
    themeLight: 'Light mode',
    langSwitch: 'فارسی',
    tabs: {
      web: 'Web',
      images: 'Images',
      videos: 'Videos',
      news: 'News',
    },
    aiOverview: 'Smart Overview',
    showLess: 'Show less',
    showMore: 'Read more',
    sourcesLabel: 'Verified sources',
    relatedSearches: 'Related searches',
    resultsCount: (count, ms) => `${count} results in ${(ms / 1000).toFixed(2)}s`,
    savePage: 'Save to favorites',
    savedPage: 'Saved',
    openSite: 'Open site',
    openImageSource: 'View original source',
    watchVideo: 'Watch video',
    close: 'Close',
    retry: 'Try again',
    noResultsTitle: 'No results found',
    noResultsDesc: 'Try different keywords or a broader search term.',
    clearHistory: 'Clear history',
    confirmClearHistory: 'Remove all items from your search history?',
    confirm: 'Clear all',
    cancel: 'Cancel',
    clearAll: 'Clear all',
    emptyHistoryTitle: 'No search history yet',
    emptyHistoryDesc: 'Your recent searches will appear here for quick access.',
    emptyBookmarksTitle: 'No saved pages yet',
    emptyBookmarksDesc: 'Click the bookmark icon on any result to keep it in your favorites.',
    filterHistoryPlaceholder: 'Filter history...',
    allCategories: 'All',
    footerNote: 'NOVA SEARCH — Next-generation live web search',
    shortcutHint: 'Press / to focus search',
    dimensions: 'Dimensions',
    license: 'License',
    loadingWeb: 'Searching the live web...',
    loadingImages: 'Fetching high-resolution images...',
    loadingVideos: 'Finding relevant videos...',
    loadingNews: 'Gathering the latest news...',
    removeItem: 'Remove',
    viewAllHistory: 'View all',
    viewAllSaved: 'Manage saved',
    suggestionsLabel: 'Suggestions',
    historyMatchLabel: 'From history',
    backHome: 'Home',
  },
};
