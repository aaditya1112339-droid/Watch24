import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signOutFirebase } from '../lib/firebase';
import {
  loadFirestoreUserPreferences,
  removeFirestoreArticleBookmark,
  saveFirestoreArticleBookmark,
  saveFirestoreUserPreferences,
} from '../lib/firestoreSync';
import type {
  Advertisement,
  CountryGeoHierarchy,
  CountryProfile,
  CoverageTransparency,
  DetectedLocation,
  DisasterAlert,
  GlobalEvent,
  NewsArticle,
  NewsCategory,
  PublisherRecord,
  SocialPost,
  UserProfile,
  Watch24Page,
} from '../types/watch24';

export const SUPPORTED_LANGUAGES = [
  'English',
  'Nepali',
  'Hindi',
  'Bengali',
  'Urdu',
  'Sinhala',
  'Dhivehi',
  'Spanish',
  'French',
  'Arabic',
  'German',
  'Portuguese',
  'Japanese',
  'Chinese',
  'Russian',
  'Korean',
  'Italian',
  'Turkish',
] as const;

interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface Watch24ContextValue {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  preferredLanguage: string;
  setPreferredLanguage: (lang: string) => void;
  activePage: Watch24Page;
  setActivePage: (page: Watch24Page) => void;
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  homeCountryCode: string;
  setHomeCountryCode: (code: string) => void;
  homeAdminRegion: string;
  homeCity: string;
  locationDetectionEnabled: boolean;
  setLocationDetectionEnabled: (enabled: boolean) => void;
  setLocationPreference: (opts: {
    countryCode: string;
    adminRegion?: string;
    city?: string;
    navigateToExplorer?: boolean;
    source?: 'manual' | 'auto';
  }) => void;
  geoHierarchies: CountryGeoHierarchy[];
  selectedCountryCode: string;
  selectCountry: (codeOrName: string, navigateToExplorer?: boolean) => void;
  openCountryNews: (codeOrName: string) => void;
  selectedEvent: GlobalEvent | null;
  setSelectedEvent: (ev: GlobalEvent | null) => void;
  focusCoordinates: { lat: number; lng: number; zoom?: number } | null;
  focusOnMap: (lat: number, lng: number, zoom?: number, switchToMapPage?: boolean) => void;

  articles: NewsArticle[];
  events: GlobalEvent[];
  disasters: DisasterAlert[];
  countries: CountryProfile[];
  publishers: PublisherRecord[];
  allPublishers: PublisherRecord[];
  coverage: CoverageTransparency | null;
  advertisements: Advertisement[];
  isFallbackNews: boolean;
  isFallbackDisasters: boolean;
  lastUpdatedAt: string | null;
  loadingCore: boolean;
  coreError: string | null;
  refreshCoreData: () => Promise<void>;

  socialPosts: SocialPost[];
  socialPlatformCounts: Record<string, number>;
  xApiV2Configured: boolean;
  loadingSocial: boolean;
  refreshSocialFeed: (force?: boolean) => Promise<void>;

  interests: NewsCategory[];
  toggleInterest: (cat: NewsCategory) => void;

  token: string | null;
  user: UserProfile | null;
  setAuthSession: (token: string | null, user: UserProfile | null) => void;
  registerExternalSignOut: (handler: () => Promise<void>) => void;
  logout: () => void;

  savedArticles: NewsArticle[];
  isArticleSaved: (id: string) => boolean;
  toggleSaveArticle: (article: NewsArticle) => Promise<void>;
  shareArticle: (article: { title: string; url: string }) => Promise<void>;
  reportItem: (targetType: 'article' | 'event', targetId: string, targetTitle: string, reason: string) => Promise<void>;
  detectedLocation: DetectedLocation | null;
  detectGpsCountry: (silent?: boolean) => Promise<CountryProfile | null>;

  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;

  toasts: ToastMessage[];
  pushToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const Watch24Context = createContext<Watch24ContextValue | null>(null);

export const Watch24Provider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [preferredLanguage, setPreferredLanguage] = useState<string>('English');
  const [activePage, setActivePage] = useState<Watch24Page>('dashboard');
  const [globalQuery, setGlobalQuery] = useState('');
  const [homeCountryCode, setHomeCountryCodeState] = useState<string>(() => {
    try {
      return localStorage.getItem('watch24_guest_country') || 'GLOBAL';
    } catch {
      return 'GLOBAL';
    }
  });
  const [homeAdminRegion, setHomeAdminRegionState] = useState<string>(() => {
    try {
      return localStorage.getItem('watch24_guest_admin_region') || '';
    } catch {
      return '';
    }
  });
  const [homeCity, setHomeCityState] = useState<string>(() => {
    try {
      return localStorage.getItem('watch24_guest_city') || '';
    } catch {
      return '';
    }
  });
  const [locationDetectionEnabled, setLocationDetectionEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('watch24_loc_detect_disabled') !== '1';
    } catch {
      return true;
    }
  });
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(() => {
    try {
      return localStorage.getItem('watch24_guest_country') || 'GLOBAL';
    } catch {
      return 'GLOBAL';
    }
  });
  const [geoHierarchies, setGeoHierarchies] = useState<CountryGeoHierarchy[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<GlobalEvent | null>(null);
  const [focusCoordinates, setFocusCoordinates] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [detectedLocation, setDetectedLocation] = useState<DetectedLocation | null>(() => {
    try {
      if (localStorage.getItem('watch24_loc_detect_disabled') === '1') return null;
      const raw = localStorage.getItem('watch24_detected_location');
      return raw ? (JSON.parse(raw) as DetectedLocation) : null;
    } catch {
      return null;
    }
  });

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [events, setEvents] = useState<GlobalEvent[]>([]);
  const [disasters, setDisasters] = useState<DisasterAlert[]>([]);
  const [countries, setCountries] = useState<CountryProfile[]>([]);
  const [publishers, setPublishers] = useState<PublisherRecord[]>([]);
  const [allPublishers, setAllPublishers] = useState<PublisherRecord[]>([]);
  const [coverage, setCoverage] = useState<CoverageTransparency | null>(null);
  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [isFallbackNews, setIsFallbackNews] = useState(false);
  const [isFallbackDisasters, setIsFallbackDisasters] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [loadingCore, setLoadingCore] = useState(true);
  const [coreError, setCoreError] = useState<string | null>(null);

  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [socialPlatformCounts, setSocialPlatformCounts] = useState<Record<string, number>>({});
  const [xApiV2Configured, setXApiV2Configured] = useState(false);
  const [loadingSocial, setLoadingSocial] = useState(true);

  const [interests, setInterests] = useState<NewsCategory[]>([
    'National headlines',
    'Politics',
    'Technology',
    'Natural disasters',
    'Infrastructure',
    'International relations',
  ]);

  // Auth held strictly in React memory (no localStorage token persistence)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [savedArticles, setSavedArticles] = useState<NewsArticle[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const externalSignOutRef = React.useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const pushToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const autoLocationBootedRef = React.useRef(false);
  const initialNewsSyncedRef = React.useRef(false);

  const buildNewsFeedUrl = useCallback(
    (
      countryCode: string,
      adminRegion: string,
      city: string,
      userInterests: NewsCategory[]
    ) => {
      const params = new URLSearchParams();
      if (countryCode && countryCode !== 'GLOBAL' && countryCode !== 'ALL') {
        params.set('sort', 'local-first');
        params.set('homeCountry', countryCode);
        if (adminRegion) params.set('adminRegion', adminRegion);
        if (city) params.set('city', city);
      } else {
        params.set('sort', 'balanced');
      }
      if (userInterests.length > 0) {
        params.set('interests', userInterests.join(','));
      }
      return `/api/news?${params.toString()}`;
    },
    []
  );

  const buildSocialFeedUrl = useCallback(
    (countryCode: string, adminRegion: string, city: string, force = false) => {
      const params = new URLSearchParams({ sort: 'local-first' });
      if (countryCode && countryCode !== 'GLOBAL' && countryCode !== 'ALL') {
        params.set('homeCountry', countryCode);
        if (adminRegion) params.set('adminRegion', adminRegion);
        if (city) params.set('city', city);
      }
      if (force) params.set('force', '1');
      return `/api/social?${params.toString()}`;
    },
    []
  );

  const refreshSocialFeed = useCallback(
    async (force = false) => {
      setLoadingSocial(true);
      try {
        const url = buildSocialFeedUrl(homeCountryCode, homeAdminRegion, homeCity, force);
        const resp = await fetch(url);
        if (!resp.ok) return;
        const json = (await resp.json()) as {
          posts?: SocialPost[];
          platformCounts?: Record<string, number>;
          xApiV2Configured?: boolean;
        };
        setSocialPosts(json.posts || []);
        setSocialPlatformCounts(json.platformCounts || {});
        setXApiV2Configured(Boolean(json.xApiV2Configured));
      } catch {
        // Non-fatal social feed miss
      } finally {
        setLoadingSocial(false);
      }
    },
    [buildSocialFeedUrl, homeCountryCode, homeAdminRegion, homeCity]
  );

  const refreshCoreData = useCallback(async () => {
    setLoadingCore(true);
    setCoreError(null);
    try {
      const newsUrl = buildNewsFeedUrl(homeCountryCode, homeAdminRegion, homeCity, interests);
      const [
        newsRes,
        eventsRes,
        disastersRes,
        countriesRes,
        publishersRes,
        allPublishersRes,
        coverageRes,
        adsRes,
        geoRes,
      ] = await Promise.all([
        fetch(newsUrl),
        fetch('/api/events'),
        fetch('/api/disasters'),
        fetch('/api/countries'),
        fetch('/api/publishers'),
        fetch('/api/publishers?includeAll=1'),
        fetch('/api/coverage'),
        fetch('/api/ads/active'),
        fetch('/api/geo/hierarchy'),
      ]);

      if (!newsRes.ok || !eventsRes.ok || !disastersRes.ok) {
        throw new Error('Failed to retrieve live Watch24 feeds from backend');
      }

      const newsJson = await newsRes.json();
      const eventsJson = await eventsRes.json();
      const disastersJson = await disastersRes.json();
      const countriesJson = countriesRes.ok ? await countriesRes.json() : { countries: [] };
      const publishersJson = publishersRes.ok ? await publishersRes.json() : { publishers: [] };
      const allPublishersJson = allPublishersRes.ok ? await allPublishersRes.json() : { publishers: [] };
      const coverageJson = coverageRes.ok ? await coverageRes.json() : { coverage: null };
      const adsJson = adsRes.ok ? await adsRes.json() : { advertisements: [] };
      const geoJson = geoRes.ok ? await geoRes.json() : { hierarchies: [] };

      setArticles(newsJson.articles || []);
      setIsFallbackNews(Boolean(newsJson.isFallbackSnapshot));
      setEvents(eventsJson.events || []);
      setDisasters(disastersJson.disasters || []);
      setIsFallbackDisasters(Boolean(disastersJson.isFallbackSnapshot));
      setCountries(countriesJson.countries || []);
      setPublishers(publishersJson.publishers || []);
      setAllPublishers(allPublishersJson.publishers || publishersJson.publishers || []);
      setCoverage(coverageJson.coverage || null);
      setAdvertisements(adsJson.advertisements || []);
      setGeoHierarchies(geoJson.hierarchies || []);
      setLastUpdatedAt(newsJson.lastUpdatedAt || new Date().toISOString());

      if (eventsJson.events?.length) {
        setSelectedEvent((prev) => prev || eventsJson.events[0]);
      }
    } catch (err) {
      setCoreError(err instanceof Error ? err.message : 'Unable to connect to Watch24 backend');
    } finally {
      setLoadingCore(false);
    }
  }, [buildNewsFeedUrl, homeCountryCode, homeAdminRegion, homeCity, interests]);

  useEffect(() => {
    refreshCoreData();
    const timer = setInterval(() => {
      refreshCoreData();
    }, 1000 * 60 * 5);
    return () => clearInterval(timer);
  }, [refreshCoreData]);

  useEffect(() => {
    refreshSocialFeed(false);
    const timer = setInterval(() => {
      refreshSocialFeed(false);
    }, 1000 * 60 * 5);
    return () => clearInterval(timer);
  }, [refreshSocialFeed]);

  // Fast feed re-rank & dynamic local hydration whenever user location or interests update
  useEffect(() => {
    if (!initialNewsSyncedRef.current) {
      initialNewsSyncedRef.current = true;
      return;
    }
    let cancelled = false;
    const url = buildNewsFeedUrl(homeCountryCode, homeAdminRegion, homeCity, interests);
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((newsJson) => {
        if (!cancelled && newsJson?.articles) {
          setArticles(newsJson.articles);
          setIsFallbackNews(Boolean(newsJson.isFallbackSnapshot));
          setLastUpdatedAt(newsJson.lastUpdatedAt || new Date().toISOString());
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [buildNewsFeedUrl, homeCountryCode, homeAdminRegion, homeCity, interests]);

  const persistUserPreferences = useCallback(
    (next: {
      countryCode: string;
      adminRegion?: string;
      city?: string;
      locationDetectionEnabled?: boolean;
      interests?: NewsCategory[];
    }) => {
      const cleanCountry = next.countryCode.trim().toUpperCase() || 'GLOBAL';
      const cleanRegion = next.adminRegion ?? '';
      const cleanCity = next.city ?? '';
      const cleanDetect = next.locationDetectionEnabled ?? locationDetectionEnabled;
      const cleanInterests = next.interests ?? interests;

      if (token) {
        fetch('/api/user/preferences', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            countryCode: cleanCountry,
            adminRegion: cleanRegion,
            city: cleanCity,
            locationDetectionEnabled: cleanDetect,
            interests: cleanInterests,
          }),
        }).catch(() => {});
      }
      if (user?.id) {
        saveFirestoreUserPreferences({
          userId: user.id,
          countryCode: cleanCountry,
          adminRegion: cleanRegion || undefined,
          city: cleanCity || undefined,
          preferredLanguage,
          locationDetectionEnabled: cleanDetect,
          interests: cleanInterests,
        }).catch(() => {});
      }
    },
    [token, user?.id, interests, locationDetectionEnabled, preferredLanguage]
  );

  const setLocationPreference = useCallback(
    (opts: {
      countryCode: string;
      adminRegion?: string;
      city?: string;
      navigateToExplorer?: boolean;
      source?: 'manual' | 'auto';
    }) => {
      const normalized = opts.countryCode.trim().toUpperCase() || 'GLOBAL';
      const nextRegion = (opts.adminRegion || '').trim();
      const nextCity = (opts.city || '').trim();

      setHomeCountryCodeState(normalized);
      setSelectedCountryCode(normalized);
      setHomeAdminRegionState(nextRegion);
      setHomeCityState(nextCity);

      try {
        if (opts.source !== 'auto') {
          localStorage.setItem('watch24_manual_location_locked', '1');
        }
        if (user?.id) {
          localStorage.setItem(`watch24_country_${user.id}`, normalized);
        } else {
          localStorage.setItem('watch24_guest_country', normalized);
        }
        localStorage.setItem('watch24_guest_admin_region', nextRegion);
        localStorage.setItem('watch24_guest_city', nextCity);
      } catch {
        // Ignore storage errors
      }

      setUser((prev) =>
        prev ? { ...prev, countryCode: normalized, adminRegion: nextRegion, city: nextCity } : prev
      );
      persistUserPreferences({
        countryCode: normalized,
        adminRegion: nextRegion,
        city: nextCity,
      });

      if (opts.navigateToExplorer && normalized !== 'GLOBAL') {
        setActivePage('countries');
      }
    },
    [user?.id, persistUserPreferences]
  );

  const setHomeCountryCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase() || 'GLOBAL';
      setLocationPreference({
        countryCode: normalized,
        adminRegion: normalized === homeCountryCode ? homeAdminRegion : '',
        city: normalized === homeCountryCode ? homeCity : '',
      });
    },
    [homeCountryCode, homeAdminRegion, homeCity, setLocationPreference]
  );

  const setLocationDetectionEnabled = useCallback(
    (enabled: boolean) => {
      setLocationDetectionEnabledState(enabled);
      try {
        localStorage.setItem('watch24_loc_detect_disabled', enabled ? '0' : '1');
        if (!enabled) {
          localStorage.removeItem('watch24_detected_location');
        }
      } catch {
        // Ignore storage errors
      }
      if (!enabled) {
        setDetectedLocation(null);
      }
      persistUserPreferences({
        countryCode: homeCountryCode,
        adminRegion: homeAdminRegion,
        city: homeCity,
        locationDetectionEnabled: enabled,
      });
      pushToast(
        enabled ? 'Device location detection enabled' : 'Location detection disabled — using manual selection only',
        'info'
      );
    },
    [homeCountryCode, homeAdminRegion, homeCity, persistUserPreferences, pushToast]
  );

  const setAuthSession = useCallback((newToken: string | null, newUser: UserProfile | null) => {
    setToken(newToken);
    if (newUser) {
      let cachedUserCountry = '';
      try {
        cachedUserCountry = localStorage.getItem(`watch24_country_${newUser.id}`) || '';
      } catch {
        cachedUserCountry = '';
      }
      const serverCountry = newUser.countryCode?.trim().toUpperCase() || 'GLOBAL';
      const effectiveCountry =
        serverCountry !== 'GLOBAL'
          ? serverCountry
          : cachedUserCountry && cachedUserCountry !== 'GLOBAL'
          ? cachedUserCountry
          : 'GLOBAL';

      setUser({ ...newUser, countryCode: effectiveCountry });
      setHomeCountryCodeState(effectiveCountry);
      setSelectedCountryCode(effectiveCountry);
      if (newUser.adminRegion) setHomeAdminRegionState(newUser.adminRegion);
      if (newUser.city) setHomeCityState(newUser.city);
      if (typeof newUser.locationDetectionEnabled === 'boolean') {
        setLocationDetectionEnabledState(newUser.locationDetectionEnabled);
      }
      try {
        localStorage.setItem(`watch24_country_${newUser.id}`, effectiveCountry);
      } catch {
        // Ignore storage errors
      }

      if (newUser.interests?.length) {
        setInterests(newUser.interests);
      }

      // Also pull cloud Firestore preferences once Firebase auth completes
      setTimeout(() => {
        loadFirestoreUserPreferences(newUser.id)
          .then((fbPrefs) => {
            if (!fbPrefs) return;
            if (fbPrefs.countryCode && fbPrefs.countryCode !== 'GLOBAL' && effectiveCountry === 'GLOBAL') {
              setHomeCountryCodeState(fbPrefs.countryCode);
              setSelectedCountryCode(fbPrefs.countryCode);
            }
            if (fbPrefs.adminRegion && !newUser.adminRegion) setHomeAdminRegionState(fbPrefs.adminRegion);
            if (fbPrefs.city && !newUser.city) setHomeCityState(fbPrefs.city);
          })
          .catch(() => {});
      }, 600);
    } else {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch('/api/user/saved', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.saved) {
          setSavedArticles(data.saved.map((s: { article: NewsArticle }) => s.article));
        }
      })
      .catch(() => {});
  }, [token]);

  const registerExternalSignOut = useCallback((handler: () => Promise<void>) => {
    externalSignOutRef.current = handler;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSavedArticles([]);
    try {
      localStorage.removeItem('watch24_guest_country');
      localStorage.removeItem('watch24_guest_admin_region');
      localStorage.removeItem('watch24_guest_city');
    } catch {
      // Ignore storage errors
    }
    setHomeCountryCodeState('GLOBAL');
    setHomeAdminRegionState('');
    setHomeCityState('');
    setSelectedCountryCode('GLOBAL');
    setActivePage((prev) => (prev === 'admin' ? 'dashboard' : prev));
    if (externalSignOutRef.current) {
      externalSignOutRef.current().catch(() => {});
    }
    signOutFirebase().catch(() => {});
    pushToast('Signed out of Watch24 session', 'info');
  }, [pushToast]);

  const selectCountry = useCallback(
    (codeOrName: string, navigateToExplorer = false) => {
      const q = codeOrName.trim().toLowerCase();
      if (!q || q === 'global' || q === 'world') {
        setSelectedCountryCode('GLOBAL');
        if (navigateToExplorer) {
          setActivePage('countries');
        }
        return;
      }
      const match = countries.find(
        (c) =>
          c.code.toLowerCase() === q ||
          c.iso3.toLowerCase() === q ||
          c.name.toLowerCase() === q ||
          c.nativeNames?.some((n) => n.toLowerCase() === q) ||
          c.altSpellings?.some((s) => s.toLowerCase() === q)
      );
      const code = match ? match.code : codeOrName.toUpperCase();
      setSelectedCountryCode(code);
      if (navigateToExplorer) {
        setActivePage('countries');
      }
    },
    [countries]
  );

  const openCountryNews = useCallback(
    (codeOrName: string) => {
      selectCountry(codeOrName, true);
    },
    [selectCountry]
  );

  const focusOnMap = useCallback((lat: number, lng: number, zoom = 5, switchToMapPage = false) => {
    setFocusCoordinates({ lat, lng, zoom });
    if (switchToMapPage) {
      setActivePage('world-map');
    }
  }, []);

  const toggleInterest = useCallback(
    (cat: NewsCategory) => {
      setInterests((prev) => {
        const next = prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat];
        persistUserPreferences({
          countryCode: homeCountryCode,
          adminRegion: homeAdminRegion,
          city: homeCity,
          interests: next,
        });
        return next;
      });
    },
    [homeCountryCode, homeAdminRegion, homeCity, persistUserPreferences]
  );

  const isArticleSaved = useCallback(
    (id: string) => savedArticles.some((a) => a.id === id),
    [savedArticles]
  );

  const toggleSaveArticle = useCallback(
    async (article: NewsArticle) => {
      const exists = savedArticles.some((a) => a.id === article.id);
      if (exists) {
        setSavedArticles((prev) => prev.filter((a) => a.id !== article.id));
        if (token) {
          await fetch(`/api/user/saved/${encodeURIComponent(article.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => {});
        }
        if (user?.id) {
          removeFirestoreArticleBookmark(user.id, article.id).catch(() => {});
        }
        pushToast('Removed from Saved News', 'info');
      } else {
        setSavedArticles((prev) => [article, ...prev]);
        if (token) {
          await fetch('/api/user/saved', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ article }),
          }).catch(() => {});
        }
        if (user?.id) {
          saveFirestoreArticleBookmark(user.id, article).catch(() => {});
        }
        pushToast('Saved to your Watch24 library', 'success');
      }
    },
    [savedArticles, token, user?.id, pushToast]
  );

  const shareArticle = useCallback(
    async (article: { title: string; url: string }) => {
      try {
        if (navigator.share) {
          await navigator.share({ title: article.title, url: article.url });
          return;
        }
      } catch {
        // Fallback to clipboard copy if Web Share cancelled or unavailable
      }
      try {
        await navigator.clipboard.writeText(`${article.title} — ${article.url}`);
        pushToast('Article link copied to clipboard', 'success');
      } catch {
        pushToast('Unable to copy link automatically', 'error');
      }
    },
    [pushToast]
  );

  const reportItem = useCallback(
    async (targetType: 'article' | 'event', targetId: string, targetTitle: string, reason: string) => {
      const resp = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ targetType, targetId, targetTitle, reason }),
      });
      if (resp.ok) {
        pushToast('Report submitted for review', 'success');
      } else {
        pushToast('Failed to submit report', 'error');
      }
    },
    [token, pushToast]
  );

  const detectGpsCountry = useCallback(
    async (silent = false): Promise<CountryProfile | null> => {
      if (!locationDetectionEnabled) {
        if (!silent) pushToast('Location detection is disabled in your location preferences', 'info');
        return null;
      }
      if (!silent) {
        try {
          localStorage.removeItem('watch24_manual_location_locked');
        } catch {
          // Ignore storage error
        }
      }
      if (!navigator.geolocation) {
        if (!silent) pushToast('Browser geolocation is not supported on this device', 'error');
        return null;
      }
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              const resp = await fetch(
                `/api/countries/locate?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`
              );
              if (!resp.ok) throw new Error('Location lookup failed');
              const data = (await resp.json()) as {
                country: CountryProfile;
                localLocation?: DetectedLocation;
              };
              if (data.country) {
                const localLoc: DetectedLocation = data.localLocation || {
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                  countryCode: data.country.code,
                  countryName: data.country.name,
                  city: data.country.capital,
                  localAreaLabel: `${data.country.capital}, ${data.country.name}`,
                  detectedAt: new Date().toISOString(),
                };
                setDetectedLocation(localLoc);
                try {
                  localStorage.setItem('watch24_detected_location', JSON.stringify(localLoc));
                } catch {
                  // Ignore storage errors
                }
                setLocationPreference({
                  countryCode: data.country.code,
                  adminRegion: localLoc.state || '',
                  city: localLoc.city || '',
                  source: silent ? 'auto' : 'manual',
                });
                if (!silent) {
                  pushToast(`Default location set from GPS: ${localLoc.localAreaLabel}`, 'success');
                }
                resolve(data.country);
                return;
              }
            } catch {
              if (!silent) pushToast('Could not match coordinates to a country', 'error');
            }
            resolve(null);
          },
          (err) => {
            if (!silent) {
              pushToast(
                err.code === 1
                  ? 'Location permission declined — select any country or city manually instead'
                  : 'Unable to determine GPS location',
                'info'
              );
            }
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 1000 * 60 * 10 }
        );
      });
    },
    [locationDetectionEnabled, pushToast, setLocationPreference]
  );

  // Automatic default location detection from GPS (with IP-region fallback) on startup
  useEffect(() => {
    if (autoLocationBootedRef.current) return;
    autoLocationBootedRef.current = true;

    if (!locationDetectionEnabled) return;
    let manuallyLocked = false;
    try {
      manuallyLocked = localStorage.getItem('watch24_manual_location_locked') === '1';
    } catch {
      manuallyLocked = false;
    }
    if (manuallyLocked) return;

    const runAutoDetect = async () => {
      // 1. If browser GPS permission is already granted OR no default location has been set yet, ask GPS silently
      let shouldPromptGps = homeCountryCode === 'GLOBAL';
      try {
        if (navigator.permissions?.query) {
          const perm = await navigator.permissions.query({ name: 'geolocation' });
          if (perm.state === 'granted') shouldPromptGps = true;
          else if (perm.state === 'denied') shouldPromptGps = false;
        }
      } catch {
        // Fallback: keep shouldPromptGps based on GLOBAL state
      }

      if (shouldPromptGps) {
        const gpsMatched = await detectGpsCountry(true);
        if (gpsMatched) return;
      }

      // 2. If still GLOBAL (GPS unavailable/pending/declined), hydrate default location via server geo fallback
      if (homeCountryCode === 'GLOBAL') {
        try {
          const resp = await fetch('/api/location/auto');
          if (!resp.ok) return;
          const data = (await resp.json()) as {
            detected?: boolean;
            country?: CountryProfile | null;
            localLocation?: DetectedLocation | null;
          };
          if (data.detected && data.country) {
            if (data.localLocation) {
              setDetectedLocation(data.localLocation);
              try {
                localStorage.setItem('watch24_detected_location', JSON.stringify(data.localLocation));
              } catch {
                // Ignore storage errors
              }
            }
            setLocationPreference({
              countryCode: data.country.code,
              adminRegion: data.localLocation?.state || '',
              city: data.localLocation?.city || '',
              source: 'auto',
            });
          }
        } catch {
          // Ignore non-fatal auto-location error
        }
      }
    };

    runAutoDetect();
  }, [locationDetectionEnabled, homeCountryCode, detectGpsCountry, setLocationPreference]);

  return (
    <Watch24Context.Provider
      value={{
        theme,
        toggleTheme,
        preferredLanguage,
        setPreferredLanguage,
        activePage,
        setActivePage,
        globalQuery,
        setGlobalQuery,
        homeCountryCode,
        setHomeCountryCode,
        homeAdminRegion,
        homeCity,
        locationDetectionEnabled,
        setLocationDetectionEnabled,
        setLocationPreference,
        geoHierarchies,
        selectedCountryCode,
        selectCountry,
        openCountryNews,
        selectedEvent,
        setSelectedEvent,
        focusCoordinates,
        focusOnMap,
        articles,
        events,
        disasters,
        countries,
        publishers,
        allPublishers,
        coverage,
        advertisements,
        isFallbackNews,
        isFallbackDisasters,
        lastUpdatedAt,
        loadingCore,
        coreError,
        refreshCoreData,
        socialPosts,
        socialPlatformCounts,
        xApiV2Configured,
        loadingSocial,
        refreshSocialFeed,
        interests,
        toggleInterest,
        token,
        user,
        setAuthSession,
        registerExternalSignOut,
        logout,
        savedArticles,
        isArticleSaved,
        toggleSaveArticle,
        shareArticle,
        reportItem,
        detectedLocation,
        detectGpsCountry,
        authModalOpen,
        setAuthModalOpen,
        toasts,
        pushToast,
      }}
    >
      {children}
    </Watch24Context.Provider>
  );
};

export function useWatch24(): Watch24ContextValue {
  const ctx = useContext(Watch24Context);
  if (!ctx) throw new Error('useWatch24 must be used inside Watch24Provider');
  return ctx;
}
