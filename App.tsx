
import React, { useState, useEffect, useCallback } from 'react';
import { HashRouter } from 'react-router-dom';
import { Header } from './components/Header';
import { NewsCard } from './components/NewsCard';
import { AnalysisModal } from './components/AnalysisModal';
import { BreakingTicker } from './components/BreakingTicker';
import { GuidePage } from './pages/GuidePage';
import { MarketSidebar } from './components/MarketSidebar';
import { ReaderModal } from './components/ReaderModal';
import { ChatAssistant } from './components/ChatAssistant';
import { SubscriptionSection } from './components/SubscriptionSection';
import { DeepDiveModal } from './components/DeepDiveModal';
import { fetchNewsByCategory, analyzeArticle, generateBriefing, fetchMarketData, chatWithAI, generateDeepDiveReport } from './services/geminiService';
import { Category, Article, AIAnalysisResult, Language, MarketData, UserPreferences, DeepDiveReport } from './types';
import { translations } from './translations';
import { RotateCw, Bell, Play, Loader2, StopCircle, Bookmark, Sparkles } from 'lucide-react';

const AUTO_UPDATE_INTERVAL = 2 * 60 * 60 * 1000; // 2 Hours

const App: React.FC = () => {
  // --- Persistence Logic with Robust Safety Checks ---

  const [currentCategory, setCurrentCategory] = useState<Category>(() => {
    try {
      const saved = localStorage.getItem('nexus_category');
      // Validate that the saved category actually exists in our enum
      if (saved && Object.values(Category).includes(saved as Category)) {
        return saved as Category;
      }
    } catch (e) {
      console.warn("Error reading category from storage", e);
    }
    return Category.GENERAL;
  });
  
  const [currentLang, setCurrentLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('nexus_lang');
      // Validate that the saved language exists in our enum
      if (saved && Object.values(Language).includes(saved as Language)) {
        return saved as Language;
      }
    } catch (e) {
      console.warn("Error reading language from storage", e);
    }
    return Language.FR;
  });

  // Robustly load saved articles, filtering out corrupted data (nulls, missing IDs)
  const [savedArticles, setSavedArticles] = useState<Article[]>(() => {
    try {
      const saved = localStorage.getItem('nexus_saved_articles');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        // Filter out invalid entries that might crash the app
        return parsed.filter(a => a && typeof a === 'object' && a.id && a.title);
      }
      return [];
    } catch (e) {
      console.error("Error parsing saved articles, resetting storage", e);
      return [];
    }
  });

  const [userPreferences, setUserPreferences] = useState<UserPreferences | null>(() => {
    try {
      const saved = localStorage.getItem('nexus_prefs');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const [articles, setArticles] = useState<Article[]>([]);
  const [marketData, setMarketData] = useState<MarketData[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  
  // Modal States
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [readingArticle, setReadingArticle] = useState<Article | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Deep Dive States
  const [isDeepDiveOpen, setIsDeepDiveOpen] = useState(false);
  const [deepDiveReport, setDeepDiveReport] = useState<DeepDiveReport | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  // Notifications
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  // Advanced Audio Briefing State
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [isPlayingBriefing, setIsPlayingBriefing] = useState(false);

  // --- Safe Translation Access ---
  // Fallback to English if currentLang is missing, or ensure object exists
  const t = React.useMemo(() => {
     const dict = translations[currentLang] || translations[Language.EN] || translations[Language.FR];
     // Deep fallback could be implemented here if needed, but top-level fallback prevents main crashes
     return dict;
  }, [currentLang]);

  // Direction and Font handling for Arabic
  useEffect(() => {
    localStorage.setItem('nexus_lang', currentLang);
    
    if (currentLang === Language.AR) {
      document.documentElement.dir = 'rtl';
      document.documentElement.lang = 'ar';
    } else {
      document.documentElement.dir = 'ltr';
      document.documentElement.lang = currentLang.toLowerCase().substring(0, 2);
    }
  }, [currentLang]);

  useEffect(() => {
    localStorage.setItem('nexus_category', currentCategory);
  }, [currentCategory]);

  useEffect(() => {
    localStorage.setItem('nexus_saved_articles', JSON.stringify(savedArticles));
  }, [savedArticles]);

  useEffect(() => {
    if (userPreferences) {
      localStorage.setItem('nexus_prefs', JSON.stringify(userPreferences));
    } else {
      localStorage.removeItem('nexus_prefs');
    }
  }, [userPreferences]);

  // Mock Push Notification Logic
  useEffect(() => {
    if (!notificationsEnabled || !userPreferences?.alerts.breaking) return;

    // Simulate a random notification arriving
    const interval = setInterval(() => {
       // 20% chance every minute to trigger a fake alert
       if (Math.random() > 0.8) {
          const msgs = [
             "⚠️ Bitcoin Surge: BTC climbs +3% in last hour.",
             "📢 Breaking: Major announcement from central bank.",
             "🚀 Tech Update: New AI model released by Google.",
             "📉 Market Alert: S&P 500 enters correction territory."
          ];
          const msg = msgs[Math.floor(Math.random() * msgs.length)];
          
          // Native Browser Notification
          if ("Notification" in window && Notification.permission === "granted") {
             new Notification("NexusAI Alert", {
                body: msg,
                icon: "https://cdn-icons-png.flaticon.com/512/3602/3602145.png"
             });
          }
       }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [notificationsEnabled, userPreferences]);


  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' && !e.ctrlKey && !e.metaKey) loadNews();
      if (e.key === 'Escape') {
        setSelectedArticle(null);
        setReadingArticle(null);
        setIsChatOpen(false);
        setIsDeepDiveOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const loadNews = useCallback(async () => {
    setIsLoading(true);
    try {
      // Always fetch market data regardless of category
      const fetchedMarket = await fetchMarketData();
      setMarketData(fetchedMarket);

      if (currentCategory === Category.SAVED) {
         // No network fetch for saved articles, handled by local state
         setLastUpdated(new Date());
      } else {
        const fetchedArticles = await fetchNewsByCategory(currentCategory, currentLang);
        // Ensure we never set null/undefined
        setArticles(fetchedArticles || []);
        setLastUpdated(new Date());
      }
    } catch (e) {
      console.error("Failed to load data", e);
      setArticles([]); // Safe fallback
    } finally {
      setIsLoading(false);
    }
  }, [currentCategory, currentLang]);

  // Initial Load
  useEffect(() => {
     loadNews();
     const interval = setInterval(() => {
         if (currentCategory !== Category.SAVED) loadNews();
     }, AUTO_UPDATE_INTERVAL);
    return () => clearInterval(interval);
  }, [currentCategory, currentLang, loadNews]);

  const handleAnalyze = async (article: Article) => {
    setSelectedArticle(article);
    setAnalysisResult(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeArticle(article, currentLang);
      setAnalysisResult(result);
    } catch (e) {
      console.error(e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSmartBriefing = async () => {
    if (isPlayingBriefing) {
      window.speechSynthesis.cancel();
      setIsPlayingBriefing(false);
      return;
    }

    setIsGeneratingBriefing(true);
    try {
      const script = await generateBriefing(displayedArticles, currentLang);
      const utterance = new SpeechSynthesisUtterance(script);
      
      const voices = window.speechSynthesis.getVoices();
      const langCode = currentLang === Language.AR ? 'ar' : currentLang.toLowerCase().substring(0, 2);
      const voice = voices.find(v => v.lang.includes(langCode));
      if (voice) utterance.voice = voice;

      utterance.onend = () => setIsPlayingBriefing(false);
      window.speechSynthesis.speak(utterance);
      setIsPlayingBriefing(true);
    } catch (e) {
      console.error("Briefing failed", e);
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  const handleDeepDive = async () => {
    // Check if t.deepDive exists to prevent crash on old translation files
    const placeholder = t?.deepDive?.placeholder || "Enter a topic";
    const topic = prompt(placeholder);
    if (!topic) return;

    setIsGeneratingReport(true);
    try {
      const report = await generateDeepDiveReport(topic, currentLang);
      if (report) {
        setDeepDiveReport(report);
        setIsDeepDiveOpen(true);
      } else {
        alert("Failed to generate report. Please check API Key.");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleChatSend = async (text: string) => {
    return await chatWithAI(text, displayedArticles, currentLang);
  };

  const toggleSave = (article: Article) => {
      if (!article || !article.id) return;

      setSavedArticles(prev => {
          const isAlreadySaved = prev.some(a => a.id === article.id);
          if (isAlreadySaved) {
              return prev.filter(a => a.id !== article.id);
          }
          return [article, ...prev];
      });
  };

  // Subscription Handlers
  const onSubscribe = (email: string) => {
     setUserPreferences({
       email,
       subscribedAt: new Date().toISOString(),
       alerts: { breaking: true, market: false, recap: true }
     });
     // Trigger immediate "Welcome" notification if allowed
     if (notificationsEnabled && "Notification" in window) {
        new Notification("NexusAI", { body: t?.subscribe?.success || "Welcome" });
     }
  };

  const onUnsubscribe = () => {
    setUserPreferences(null);
  };

  const onUpdatePrefs = (prefs: UserPreferences) => {
    setUserPreferences(prefs);
  };

  const requestNotificationPermission = async () => {
    if (!("Notification" in window)) {
      alert("Browser does not support notifications");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setNotificationsEnabled(true);
      new Notification("NexusAI News", {
        body: "Alerts Enabled. You will receive real-time updates.",
        icon: "https://cdn-icons-png.flaticon.com/512/1042/1042390.png"
      });
    }
  };

  // Logic to determine which articles to show
  // If category is SAVED, we show the local state. Otherwise, we show the fetched API state.
  let displayedArticles = currentCategory === Category.SAVED ? savedArticles : articles;
  if (!Array.isArray(displayedArticles)) displayedArticles = [];

  // Filter articles
  const filteredArticles = displayedArticles.filter(a => 
    a && (
      (a.title?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      (a.summary?.toLowerCase() || "").includes(searchQuery.toLowerCase())
    )
  );

  if (!t) return <div className="flex items-center justify-center h-screen text-white">Loading Resources...</div>;

  return (
    <HashRouter>
      <div className={`min-h-screen bg-transparent text-slate-200 selection:bg-nexus-accent selection:text-nexus-900 ${currentLang === Language.AR ? 'font-arabic' : 'font-sans'}`}>
        
        {isGuideOpen ? (
          <GuidePage onClose={() => setIsGuideOpen(false)} />
        ) : (
          <>
            <Header 
              currentLang={currentLang} 
              setLang={setCurrentLang} 
              onOpenGuide={() => setIsGuideOpen(true)}
              onSearch={setSearchQuery}
              t={t}
            />

            <BreakingTicker articles={articles} label={t.news?.breaking || "NEWS"} />

            <div className="bg-nexus-800/30 border-b border-nexus-700/50 overflow-x-auto custom-scrollbar sticky top-0 z-30 backdrop-blur-md shadow-lg">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-6 h-12">
                {Object.values(Category).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCurrentCategory(cat)}
                    className={`whitespace-nowrap text-sm font-medium transition-colors flex items-center gap-2 ${
                      currentCategory === cat 
                        ? 'text-nexus-accent border-b-2 border-nexus-accent h-full pt-0.5' 
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {cat === Category.SAVED && <Bookmark size={12} />}
                    {/* Safe access to category translation */}
                    {t.categories[cat] || cat}
                  </button>
                ))}
              </div>
            </div>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              
              <div className="flex flex-col sm:flex-row justify-between items-end sm:items-center mb-8 gap-4">
                <div>
                  <h1 className="text-3xl font-serif font-bold text-white mb-1 rtl:font-arabic flex items-center gap-3 drop-shadow-lg">
                    {t.categories[currentCategory] || currentCategory}
                    {currentCategory === Category.SAVED && <span className="text-sm bg-nexus-accent text-nexus-900 px-2 py-0.5 rounded-full font-sans">{savedArticles.length}</span>}
                  </h1>
                  <div className="flex items-center gap-4">
                    <p className="text-gray-400 text-sm flex items-center gap-2">
                      {t.news?.latestUpdate}: {lastUpdated.toLocaleTimeString()}
                      {isLoading && <RotateCw size={14} className="animate-spin" />}
                    </p>
                    <button 
                      onClick={requestNotificationPermission}
                      className={`text-xs flex items-center gap-1 border px-2 py-0.5 rounded transition-all ${
                        notificationsEnabled 
                          ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' 
                          : 'text-nexus-accent hover:text-white border-nexus-accent/30 bg-nexus-accent/10'
                      }`}
                    >
                      <Bell size={10} className={notificationsEnabled ? "fill-current" : ""} /> 
                      {notificationsEnabled ? "Push Active" : "Enable Push"}
                    </button>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 flex-wrap justify-end">
                  <button
                    onClick={handleDeepDive}
                    disabled={isGeneratingReport}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all text-sm font-bold ${
                      isGeneratingReport 
                        ? 'bg-purple-500/20 text-purple-400 border-purple-500/50 animate-pulse'
                        : 'bg-purple-600 hover:bg-purple-500 border-purple-500 text-white shadow-lg shadow-purple-900/20'
                    }`}
                  >
                    {isGeneratingReport ? (
                       <><Loader2 size={16} className="animate-spin" /> {t.deepDive?.loading || "Generating..."}</>
                    ) : (
                       <><Sparkles size={16} /> {t.nav?.research || "Deep Research"}</>
                    )}
                  </button>

                  <button
                    onClick={handleSmartBriefing}
                    disabled={isGeneratingBriefing || displayedArticles.length === 0}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all text-sm font-medium ${
                      isPlayingBriefing 
                        ? 'bg-nexus-accent text-nexus-900 border-nexus-accent animate-pulse'
                        : 'bg-nexus-800 hover:bg-nexus-700 border-nexus-600 text-gray-200'
                    }`}
                  >
                    {isGeneratingBriefing ? (
                       <><Loader2 size={16} className="animate-spin" /> {t.nav?.generating}</>
                    ) : isPlayingBriefing ? (
                       <><StopCircle size={16} /> {t.nav?.playing}</>
                    ) : (
                       <><Play size={16} /> {t.nav?.briefing}</>
                    )}
                  </button>

                  <button 
                    onClick={loadNews}
                    disabled={isLoading}
                    className="flex items-center gap-2 px-4 py-2 bg-nexus-800 hover:bg-nexus-700 rounded-lg border border-nexus-600 transition-colors text-sm"
                    title="Shortcut: 'R'"
                  >
                    <RotateCw size={16} className={isLoading ? "animate-spin" : ""} />
                    {t.nav?.refresh}
                  </button>
                </div>
              </div>

              <div className="flex flex-col lg:flex-row gap-8">
                <div className="flex-grow min-w-0">
                    {isLoading && displayedArticles.length === 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {[1,2,3,4].map(i => (
                            <div key={i} className="h-96 bg-nexus-800/30 rounded-xl animate-pulse border border-nexus-800"></div>
                        ))}
                        </div>
                    ) : filteredArticles.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {filteredArticles.map((article) => (
                            <NewsCard 
                                key={article.id} 
                                article={article} 
                                onAnalyze={handleAnalyze}
                                onRead={setReadingArticle}
                                isSaved={savedArticles.some(a => a.id === article.id)}
                                onToggleSave={toggleSave}
                                t={t}
                            />
                        ))}
                        </div>
                    ) : (
                        <div className="text-center py-20 bg-nexus-800/30 rounded-xl border border-nexus-800 border-dashed">
                            <p className="text-gray-500">
                                {currentCategory === Category.SAVED 
                                    ? "No bookmarked articles yet." 
                                    : `No articles found for "${searchQuery}"`}
                            </p>
                        </div>
                    )}
                </div>

                <MarketSidebar data={marketData} t={t} />
              </div>

              <SubscriptionSection 
                preferences={userPreferences}
                onSubscribe={onSubscribe}
                onUpdate={onUpdatePrefs}
                onUnsubscribe={onUnsubscribe}
                t={t}
              />

            </main>

            <footer className="bg-nexus-900/80 border-t border-nexus-800 py-12 backdrop-blur-md">
               <div className="max-w-7xl mx-auto px-4 text-center">
                 <div className="flex items-center justify-center gap-2 mb-4">
                    <div className="w-6 h-6 bg-nexus-accent rounded-md flex items-center justify-center">
                      <span className="text-nexus-900 font-bold text-xs">N</span>
                    </div>
                    <span className="text-xl font-serif font-bold text-gray-300">NexusAI</span>
                 </div>
                 <p className="text-gray-600 text-sm">
                   &copy; {new Date().getFullYear()} NexusAI News. {t.footer}
                 </p>
               </div>
            </footer>

            <AnalysisModal 
              isOpen={!!selectedArticle} 
              onClose={() => setSelectedArticle(null)} 
              article={selectedArticle} 
              analysis={analysisResult}
              isLoading={isAnalyzing}
              t={t}
            />
            
            <ReaderModal 
              article={readingArticle}
              onClose={() => setReadingArticle(null)}
              t={t}
            />
            
            <DeepDiveModal
              report={deepDiveReport}
              isOpen={isDeepDiveOpen}
              onClose={() => setIsDeepDiveOpen(false)}
              t={t}
            />

            <ChatAssistant 
              isOpen={isChatOpen} 
              setIsOpen={setIsChatOpen} 
              onSend={handleChatSend}
              t={t}
            />

          </>
        )}
      </div>
    </HashRouter>
  );
};

export default App;
