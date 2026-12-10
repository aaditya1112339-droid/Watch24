import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Compass,
  ExternalLink,
  Flag,
  Globe2,
  Info,
  Languages,
  Search,
  Share2,
  Sparkles,
  Video,
} from 'lucide-react';
import { ArticleThumbnail } from '../components/ArticleThumbnail';
import { useWatch24 } from '../context/Watch24Context';
import type { NewsArticle, NewsCategory, NewsScope } from '../types/watch24';

const CATEGORIES: Array<'All' | NewsCategory> = [
  'All',
  'National headlines',
  'Regional news',
  'Local city news',
  'Politics',
  'Business',
  'Economy',
  'Technology',
  'Science',
  'Education',
  'Environment',
  'Climate',
  'Natural disasters',
  'Public safety',
  'Transportation',
  'Infrastructure',
  'Sports',
  'Health',
  'Culture',
  'Entertainment',
  'International relations',
  'Community events',
];

export const HeadlinesPage: React.FC = () => {
  const {
    articles,
    countries,
    publishers,
    coverage,
    geoHierarchies,
    interests,
    homeCountryCode,
    preferredLanguage,
    globalQuery,
    setGlobalQuery,
    isArticleSaved,
    toggleSaveArticle,
    shareArticle,
    reportItem,
    openCountryNews,
    setActivePage,
    pushToast,
  } = useWatch24();

  const [category, setCategory] = useState<'All' | NewsCategory>('All');
  const [sortBy, setSortBy] = useState<
    'local-first' | 'balanced' | 'latest' | 'important' | 'relevant' | 'country' | 'category'
  >('local-first');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [adminRegionFilter, setAdminRegionFilter] = useState<string>('ALL');
  const [cityFilter, setCityFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | NewsScope>('ALL');
  const [languageFilter, setLanguageFilter] = useState<string>('ALL');
  const [publisherFilter, setPublisherFilter] = useState<string>('ALL');

  const [searchResults, setSearchResults] = useState<NewsArticle[] | null>(null);
  const [expandedTerms, setExpandedTerms] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);

  const [aiSummaries, setAiSummaries] = useState<
    Record<string, { summary: string; category: NewsCategory }>
  >({});
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [translatedArticles, setTranslatedArticles] = useState<
    Record<string, { language: string; title: string; summary: string }>
  >({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);

  const countryMap = useMemo(() => {
    const map = new Map<string, { name: string; flag: string }>();
    for (const c of countries) {
      map.set(c.code.toUpperCase(), { name: c.name, flag: c.flag });
    }
    return map;
  }, [countries]);

  // Execute live multilingual search when user types a query
  useEffect(() => {
    const q = globalQuery.trim();
    if (!q) {
      setSearchResults(null);
      setExpandedTerms([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({ q });
        if (countryFilter !== 'ALL') params.set('country', countryFilter);
        const resp = await fetch(`/api/news/search?${params.toString()}`);
        if (resp.ok && !cancelled) {
          const data = await resp.json();
          setSearchResults(data.articles || []);
          setExpandedTerms(data.expandedTerms || []);
        }
      } catch {
        // Fallback to local filter if offline
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [globalQuery, countryFilter]);

  const uniqueCountries = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of countries) {
      if (c.code && c.name) {
        map.set(c.code.toUpperCase(), c.name);
      }
    }
    for (const a of articles) {
      const code = a.countryCode?.toUpperCase();
      if (code && a.countryName && code !== 'UN' && code !== 'GL' && code !== 'GLOBAL') {
        if (!map.has(code)) map.set(code, a.countryName);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [countries, articles]);

  const uniqueLanguages = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of articles) {
      const code = a.languageCode || 'en';
      map.set(code, a.language || code.toUpperCase());
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [articles]);

  const uniquePublishers = useMemo(() => {
    const set = new Set<string>();
    for (const p of publishers) set.add(p.name);
    for (const a of articles) set.add(a.publisher);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [articles, publishers]);

  const activeHierarchy = useMemo(
    () => (countryFilter !== 'ALL' ? geoHierarchies.find((g) => g.countryCode === countryFilter) || null : null),
    [geoHierarchies, countryFilter]
  );

  const uniqueAdminRegions = useMemo(() => {
    const set = new Set<string>();
    if (activeHierarchy) {
      for (const r of activeHierarchy.regions) set.add(r.name);
    }
    for (const a of articles) {
      if (countryFilter !== 'ALL' && a.countryCode !== countryFilter) continue;
      if (a.adminRegion) set.add(a.adminRegion);
      for (const r of a.affectedRegions || []) set.add(r);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeHierarchy, articles, countryFilter]);

  const uniqueCities = useMemo(() => {
    const set = new Set<string>();
    if (activeHierarchy) {
      for (const reg of activeHierarchy.regions) {
        if (adminRegionFilter !== 'ALL' && reg.name !== adminRegionFilter) continue;
        for (const loc of reg.localities) set.add(loc.name);
      }
    }
    for (const a of articles) {
      if (countryFilter !== 'ALL' && a.countryCode !== countryFilter) continue;
      if (
        adminRegionFilter !== 'ALL' &&
        a.adminRegion !== adminRegionFilter &&
        !(a.affectedRegions || []).includes(adminRegionFilter)
      ) {
        continue;
      }
      if (a.city) set.add(a.city);
      for (const c of a.affectedCities || []) set.add(c);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeHierarchy, articles, countryFilter, adminRegionFilter]);

  const filtered = useMemo(() => {
    const basePool = searchResults !== null ? searchResults : articles;
    const interestSet = new Set(interests.map((i) => i.toLowerCase()));

    let list = basePool.filter((a) => {
      if (category !== 'All' && a.category !== category) return false;
      if (countryFilter !== 'ALL' && a.countryCode !== countryFilter) return false;
      if (
        adminRegionFilter !== 'ALL' &&
        a.adminRegion !== adminRegionFilter &&
        !(a.affectedRegions || []).includes(adminRegionFilter)
      ) {
        return false;
      }
      if (
        cityFilter !== 'ALL' &&
        a.city !== cityFilter &&
        !(a.affectedCities || []).includes(cityFilter)
      ) {
        return false;
      }
      if (regionFilter !== 'ALL' && (a.region || 'Global') !== regionFilter) return false;
      if (scopeFilter !== 'ALL' && (a.scope || 'global') !== scopeFilter) return false;
      if (languageFilter !== 'ALL' && (a.languageCode || 'en') !== languageFilter) return false;
      if (publisherFilter !== 'ALL' && a.publisher !== publisherFilter) return false;
      return true;
    });

    const relevance = (a: NewsArticle) =>
      a.importanceScore +
      (interestSet.has(a.category.toLowerCase()) ? 25 : 0) +
      (homeCountryCode !== 'GLOBAL' && a.countryCode === homeCountryCode ? 20 : 0);

    if (searchResults !== null) {
      // Preserve multilingual relevance order unless user picks explicit sort
      if (sortBy === 'latest') {
        list = [...list].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
      } else if (sortBy === 'important') {
        list = [...list].sort((a, b) => b.importanceScore - a.importanceScore);
      } else if (sortBy === 'country') {
        list = [...list].sort((a, b) => (a.countryName || 'ZZZ').localeCompare(b.countryName || 'ZZZ'));
      }
      return list;
    }

    switch (sortBy) {
      case 'local-first':
        // Preserves backend Local -> Regional -> Country -> Neighboring Region -> World Major cascade
        if (homeCountryCode === 'GLOBAL') {
          list = [...list].sort(
            (a, b) => (b.balancedScore ?? b.importanceScore) - (a.balancedScore ?? a.importanceScore)
          );
        }
        break;
      case 'balanced':
        list = [...list].sort((a, b) => (b.balancedScore ?? b.importanceScore) - (a.balancedScore ?? a.importanceScore));
        break;
      case 'important':
        list = [...list].sort((a, b) => b.importanceScore - a.importanceScore);
        break;
      case 'relevant':
        list = [...list].sort((a, b) => relevance(b) - relevance(a));
        break;
      case 'country':
        list = [...list].sort((a, b) => (a.countryName || 'ZZZ').localeCompare(b.countryName || 'ZZZ'));
        break;
      case 'category':
        list = [...list].sort((a, b) => a.category.localeCompare(b.category));
        break;
      case 'latest':
      default:
        list = [...list].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
        break;
    }

    return list;
  }, [
    articles,
    searchResults,
    category,
    countryFilter,
    adminRegionFilter,
    cityFilter,
    regionFilter,
    scopeFilter,
    languageFilter,
    publisherFilter,
    sortBy,
    interests,
    homeCountryCode,
  ]);

  const handleAiSummarize = async (art: NewsArticle) => {
    setSummarizingId(art.id);
    try {
      const resp = await fetch('/api/ai/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: art.title,
          description: art.description,
          publisher: art.publisher,
          countryName: art.countryName,
          language: preferredLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Classification failed');
      setAiSummaries((prev) => ({
        ...prev,
        [art.id]: {
          summary: data.summary,
          category: data.category,
        },
      }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to generate brief', 'error');
    } finally {
      setSummarizingId(null);
    }
  };

  const handleTranslateArticle = async (art: NewsArticle, currentSummary: string) => {
    const existing = translatedArticles[art.id];
    if (existing?.language === preferredLanguage) {
      setTranslatedArticles((prev) => {
        const next = { ...prev };
        delete next[art.id];
        return next;
      });
      return;
    }

    setTranslatingId(art.id);
    try {
      const resp = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          texts: [art.title, currentSummary],
          targetLanguage: preferredLanguage,
        }),
      });
      const data = (await resp.json()) as { translations?: string[]; error?: string };
      if (!resp.ok || !Array.isArray(data.translations)) {
        throw new Error(data.error || 'Translation failed');
      }
      setTranslatedArticles((prev) => ({
        ...prev,
        [art.id]: {
          language: preferredLanguage,
          title: data.translations![0] || art.title,
          summary: data.translations![1] || currentSummary,
        },
      }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to translate article', 'error');
    } finally {
      setTranslatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Global Headlines & Multilingual Search
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Explore balanced reporting across national, regional, and local publishers in multiple languages.
          </p>
        </div>

        {/* Multilingual Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search native names, aliases, cities (e.g. 東京, Brasil)..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Coverage Transparency Banner */}
      {coverage && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-blue-500" />
              <span className="text-slate-500 dark:text-slate-400">Countries covered:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {coverage.countriesWithArticles}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-blue-500" />
              <span className="text-slate-500 dark:text-slate-400">Languages:</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {coverage.languagesAvailable.map((l) => l.name).slice(0, 6).join(', ')}
                {coverage.languagesAvailable.length > 6 ? ` +${coverage.languagesAvailable.length - 6}` : ''}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Active Sources: </span>
              <button
                type="button"
                onClick={() => setActivePage('sources')}
                className="font-mono font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {coverage.healthyPublishersCount}/{coverage.activePublishersCount} (Sources Monitor →)
              </button>
            </div>
          </div>
          <div className="md:col-span-5 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <span>{coverage.limitationsNote}</span>
          </div>
        </div>
      )}

      {/* Multi-Dimensional Location, Language & Publisher Filters */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter by country"
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setAdminRegionFilter('ALL');
            setCityFilter('ALL');
          }}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Countries</option>
          {uniqueCountries.map(([code, name]) => (
            <option key={code} value={code}>
              {(countryMap.get(code.toUpperCase())?.flag || '🌐') + ' ' + name}
            </option>
          ))}
        </select>

        {uniqueAdminRegions.length > 0 && (
          <select
            aria-label="Filter by province or state"
            value={adminRegionFilter}
            onChange={(e) => {
              setAdminRegionFilter(e.target.value);
              setCityFilter('ALL');
            }}
            className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">
              All {activeHierarchy ? `${activeHierarchy.adminLevelLabel}s` : 'Provinces/States'}
            </option>
            {uniqueAdminRegions.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>
        )}

        {uniqueCities.length > 0 && (
          <select
            aria-label="Filter by city"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Cities</option>
            {uniqueCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by region"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Regions</option>
          <option value="Asia">Asia</option>
          <option value="Europe">Europe</option>
          <option value="America">Americas</option>
          <option value="Africa">Africa</option>
          <option value="Oceania">Oceania</option>
          <option value="Global">Global</option>
        </select>

        <select
          aria-label="Filter by scope"
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value as 'ALL' | NewsScope)}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Scopes</option>
          <option value="national">National News</option>
          <option value="regional">Regional News</option>
          <option value="local">Local City News</option>
          <option value="global">Global Editions</option>
        </select>

        <select
          aria-label="Filter by language"
          value={languageFilter}
          onChange={(e) => setLanguageFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Languages</option>
          {uniqueLanguages.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by publisher"
          value={publisherFilter}
          onChange={(e) => setPublisherFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 max-w-[180px]"
        >
          <option value="ALL">All Publishers</option>
          {uniquePublishers.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort articles"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 ml-auto"
        >
          <option value="local-first">Sort: Local-First → World Major</option>
          <option value="balanced">Sort: Balanced Global</option>
          <option value="latest">Sort: Latest</option>
          <option value="important">Sort: Most Important</option>
          <option value="relevant">Sort: Personalized Relevance</option>
          <option value="country">Sort: Country</option>
          <option value="category">Sort: Category</option>
        </select>
      </div>

      {/* Query Expansion Transparency */}
      {globalQuery.trim() && (
        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
          <span>
            {searching ? 'Running multilingual search...' : `Matched ${filtered.length} articles`}
          </span>
          {expandedTerms.length > 1 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Multilingual & alias expansion:{' '}
                <span className="font-mono text-slate-700 dark:text-slate-200">
                  {expandedTerms.slice(0, 8).join(', ')}
                </span>
              </span>
            </>
          )}
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              category === cat
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            No headlines match your current filters.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {countryFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => openCountryNews(countryFilter)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-800 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                Open Country Explorer for Live Local Feed
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setCountryFilter('ALL');
                setAdminRegionFilter('ALL');
                setCityFilter('ALL');
                setRegionFilter('ALL');
                setScopeFilter('ALL');
                setLanguageFilter('ALL');
                setPublisherFilter('ALL');
                setGlobalQuery('');
              }}
              className="px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((art) => {
            const saved = isArticleSaved(art.id);
            const aiData = aiSummaries[art.id];
            const translated = translatedArticles[art.id];
            const isTranslated = translated?.language === preferredLanguage;
            const displayCat = aiData?.category || art.category;
            const baseSummary = aiData?.summary || art.aiSummary || art.description;
            const displayTitle = isTranslated ? translated.title : art.title;
            const displaySummary = isTranslated ? translated.summary : baseSummary;
            const flag = art.countryCode ? countryMap.get(art.countryCode.toUpperCase())?.flag : undefined;

            return (
              <article
                key={art.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  {/* Image-based visual header */}
                  <div className="relative">
                    <ArticleThumbnail
                      src={art.imageUrl}
                      alt={art.title}
                      category={displayCat}
                      className="w-full h-44 rounded-none border-0 border-b border-slate-200 dark:border-slate-800"
                    />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-950/80 text-white rounded-md backdrop-blur-xs">
                        {displayCat}
                      </span>
                      {art.scope && (
                        <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-slate-950/75 text-slate-200 rounded-md backdrop-blur-xs">
                          {art.city ? `${art.city} · ` : ''}
                          {art.scope}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                      {art.countryCode && art.countryCode !== 'UN' ? (
                        <button
                          type="button"
                          onClick={() => openCountryNews(art.countryCode!)}
                          className="inline-flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer truncate"
                        >
                          {flag && <span className="text-sm leading-none">{flag}</span>}
                          <span className="truncate">
                            {art.feedTierLabel || `${art.countryName || art.countryCode}${art.adminRegion ? ` · ${art.adminRegion}` : ''}`}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          🌐 {art.feedTierLabel || art.countryName || 'Global'}
                        </span>
                      )}
                      <span className="font-mono text-[11px] shrink-0">
                        {art.language}
                        {art.corroborationCount && art.corroborationCount > 1
                          ? ` · ${art.corroborationCount} src`
                          : ''}
                      </span>
                    </div>

                    <a
                      href={art.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-base font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 leading-snug line-clamp-2 block mb-2"
                    >
                      {displayTitle}
                    </a>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {displaySummary}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                      {art.publisher}
                      {art.reportingType && (
                        <span className="ml-1.5 font-normal text-slate-400 dark:text-slate-500">
                          · {art.reportingType}
                        </span>
                      )}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {new Date(art.publishedAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => handleAiSummarize(art)}
                        disabled={summarizingId === art.id}
                        className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {summarizingId === art.id ? 'Analyzing...' : 'Brief'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTranslateArticle(art, baseSummary)}
                        disabled={translatingId === art.id}
                        title={`Translate to ${preferredLanguage}`}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          isTranslated
                            ? 'text-blue-600 dark:text-blue-400 font-semibold'
                            : 'hover:text-blue-600 dark:hover:text-blue-400'
                        }`}
                      >
                        <Languages className="w-3.5 h-3.5" />
                        {translatingId === art.id
                          ? 'Translating...'
                          : isTranslated
                          ? 'Original'
                          : 'Translate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveArticle(art)}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          saved
                            ? 'text-blue-600 dark:text-blue-400 font-semibold'
                            : 'hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        {saved ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => shareArticle(art)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => reportItem('article', art.id, art.title, 'Flagged for editorial review')}
                        title="Report article"
                        className="inline-flex items-center gap-1 hover:text-red-500 cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {art.countryCode && art.countryCode !== 'UN' && (
                        <button
                          type="button"
                          onClick={() => openCountryNews(art.countryCode!)}
                          title="Open country local news"
                          className="text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {art.videoUrl && (
                        <a
                          href={art.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                        >
                          <Video className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <a
                        href={art.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Read
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
