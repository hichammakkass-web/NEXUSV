
export enum Category {
  GENERAL = 'General News',
  POLITICS = 'Politics',
  GEOPOLITICS = 'Geopolitics',
  FINANCE = 'Finance',
  TECH = 'Technology',
  TRENDING = 'Trending',
  INSOLITE = 'Offbeat/Insolite',
  SAVED = 'Saved / Bookmarks'
}

export enum Language {
  FR = 'Français',
  EN = 'English',
  ES = 'Español',
  DE = 'Deutsch',
  AR = 'العربية'
}

export interface Article {
  id: string;
  title: string;
  summary: string;
  content?: string; // Extended content for Reader Mode
  category: Category;
  timestamp: string;
  imageUrl?: string;
  source?: string;
  sourceUrl?: string;
  relevanceScore: number; // 0-100
  tags: string[];
}

export interface MarketData {
  symbol: string;
  name: string;
  price: string;
  change: string;
  isPositive: boolean;
  history: { value: number }[]; // For sparkline charts
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

export interface AIAnalysisResult {
  bias: string;
  keyEntities: string[];
  implications: string;
  factCheckStatus: 'Verified' | 'Mixed' | 'Caution';
  summary: string;
  sentimentScore: number; // 0 to 100 (0=Negative, 100=Positive)
  readingTime: string;
}

export interface DeepDiveSection {
  heading: string;
  content: string;
}

export interface DeepDiveReport {
  title: string;
  executiveSummary: string;
  sections: DeepDiveSection[];
  futureOutlook: string;
  sources: string[];
}

export interface UserPreferences {
  email: string;
  alerts: {
    breaking: boolean;
    market: boolean;
    recap: boolean;
  };
  subscribedAt: string;
}

export interface TranslationDictionary {
  nav: {
    guide: string;
    refresh: string;
    systemStatus: string;
    briefing: string;
    research: string;
    generating: string;
    playing: string;
    searchPlaceholder: string;
  };
  categories: Record<Category, string>;
  news: {
    breaking: string;
    latestUpdate: string;
    readSource: string;
    analyze: string;
    justNow: string;
    hoursAgo: string;
    listen: string;
    stop: string;
    share: string;
    save: string;
    unsave: string;
    readMode: string;
  };
  market: {
    title: string;
    update: string;
  };
  analysis: {
    title: string;
    loading: string;
    summary: string;
    bias: string;
    reliability: string;
    implications: string;
    entities: string;
    sentiment: string;
    readingTime: string;
  };
  reader: {
    close: string;
    original: string;
  };
  chat: {
    title: string;
    placeholder: string;
    welcome: string;
    thinking: string;
  };
  subscribe: {
    title: string;
    subtitle: string;
    placeholder: string;
    button: string;
    success: string;
    manageTitle: string;
    alertTypes: {
      breaking: string;
      market: string;
      recap: string;
    };
    update: string;
    unsubscribe: string;
  };
  deepDive: {
    title: string;
    placeholder: string;
    generate: string;
    loading: string;
    reportTitle: string;
    outlook: string;
  };
  footer: string;
}