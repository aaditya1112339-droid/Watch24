import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Bot,
  CloudSun,
  Compass,
  ExternalLink,
  Globe2,
  Info,
  Languages,
  MapPin,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { ArticleThumbnail } from '../components/ArticleThumbnail';
import { NearbyServicePanel } from '../components/NearbyServicePanel';
import { WorldEventsMap } from '../components/WorldEventsMap';
import { useWatch24 } from '../context/Watch24Context';
import { PlatformBadgeIcon } from './SocialPulsePage';
import type { CountryProfile, NewsArticle, SocialPlatform, WeatherReport } from '../types/watch24';

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

const MONITOR_REGIONS = ['All', 'Asia', 'Europe', 'America', 'Africa', 'Oceania'] as const;
type MonitorRegion = (typeof MONITOR_REGIONS)[number];

export const DashboardPage: React.FC = () => {
  const {
    articles,
    events,
    disasters,
    countries,
    publishers,
    coverage,
    selectedCountryCode,
    selectedEvent,
    setActivePage,
    selectCountry,
    openCountryNews,
    focusOnMap,
    interests,
    homeCountryCode,
    homeAdminRegion,
    homeCity,
    detectedLocation,
    detectGpsCountry,
    isArticleSaved,
    toggleSaveArticle,
    shareArticle,
    loadingCore,
    coreError,
    refreshCoreData,
    socialPosts,
    socialPlatformCounts,
    loadingSocial,
    refreshSocialFeed,
    isFallbackNews,
    globalQuery,
    preferredLanguage,
    pushToast,
  } = useWatch24();

  const [socialPlatformTab, setSocialPlatformTab] = useState<'ALL' | SocialPlatform>('ALL');

  const [feedScopeTab, setFeedScopeTab] = useState<'for-you' | 'local' | 'nepal' | 'asia' | 'world'>('for-you');
  const [headlineSort, setHeadlineSort] = useState<
    'local-first' | 'balanced' | 'latest' | 'important' | 'relevant'
  >('local-first');
  const [selectedPublisher, setSelectedPublisher] = useState<string>('ALL');
  const [monitorRegion, setMonitorRegion] = useState<MonitorRegion>('All');
  const [countryDetails, setCountryDetails] = useState<{
    country: CountryProfile;
    weather: WeatherReport | null;
    headlines: NewsArticle[];
  } | null>(null);
  const [aiSummaries, setAiSummaries] = useState<
    Record<string, { text: string }>
  >({});
  const [summarizingId, setSummarizingId] = useState<string | null>(null);

  const countryMap = useMemo(() => {
    const map = new Map<string, CountryProfile>();
    for (const c of countries) {
      map.set(c.code.toUpperCase(), c);
    }
    return map;
  }, [countries]);

  useEffect(() => {
    if (!selectedCountryCode || selectedCountryCode === 'GLOBAL') {
      setCountryDetails(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/countries/${encodeURIComponent(selectedCountryCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.country) {
          setCountryDetails({
            country: data.country,
            weather: data.weather || null,
            headlines: data.headlines || [],
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedCountryCode]);

  // Top active publishers balanced across Asia, Europe, America, and global desks
  const publisherTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of articles) {
      if (!a.publisher) continue;
      counts.set(a.publisher, (counts.get(a.publisher) || 0) + 1);
    }
    const pubRegionByName = new Map(publishers.map((p) => [p.name, p.region]));
    const buckets: Record<string, string[]> = {
      Asia: [],
      Europe: [],
      America: [],
      Other: [],
    };
    for (const [name] of Array.from(counts.entries()).sort((a, b) => b[1] - a[1])) {
      const reg = pubRegionByName.get(name);
      if (reg === 'Asia' || reg === 'Europe' || reg === 'America') {
        buckets[reg].push(name);
      } else {
        buckets.Other.push(name);
      }
    }
    const balanced: string[] = [];
    const seen = new Set<string>();
    const order = ['Asia', 'Europe', 'America', 'Other'] as const;
    let idx = 0;
    while (balanced.length < 16) {
      let addedInRound = false;
      for (const bucketKey of order) {
        const candidate = buckets[bucketKey][idx];
        if (candidate && !seen.has(candidate)) {
          seen.add(candidate);
          balanced.push(candidate);
          addedInRound = true;
          if (balanced.length >= 16) break;
        }
      }
      if (!addedInRound) break;
      idx++;
    }
    return balanced;
  }, [articles, publishers]);

  useEffect(() => {
    if (selectedPublisher !== 'ALL' && !publisherTabs.includes(selectedPublisher)) {
      setSelectedPublisher('ALL');
    }
  }, [publisherTabs, selectedPublisher]);

  const liveNewsFeed = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    const normRegion = homeAdminRegion.trim().toLowerCase();
    const normCity = homeCity.trim().toLowerCase();

    let list = articles.filter((a) => {
      if (selectedPublisher !== 'ALL' && a.publisher !== selectedPublisher) return false;

      if (feedScopeTab === 'local') {
        if (homeCountryCode === 'GLOBAL') return false;
        const countryMatches =
          a.countryCode === homeCountryCode ||
          (homeCountryCode === 'NP' && a.countryName?.toLowerCase() === 'nepal');
        if (!countryMatches) return false;
        if (normCity) {
          const cityHit =
            (a.city || '').toLowerCase() === normCity ||
            (a.affectedCities || []).some((c) => c.toLowerCase() === normCity) ||
            (normRegion &&
              ((a.adminRegion || '').toLowerCase() === normRegion ||
                (a.affectedRegions || []).some((r) => r.toLowerCase() === normRegion))) ||
            (a.localImpactScore || 0) >= 65;
          if (!cityHit) return false;
        } else if (normRegion) {
          const regHit =
            (a.adminRegion || '').toLowerCase() === normRegion ||
            (a.affectedRegions || []).some((r) => r.toLowerCase() === normRegion) ||
            (a.localImpactScore || 0) >= 65;
          if (!regHit) return false;
        }
      } else if (feedScopeTab === 'nepal') {
        if (a.countryCode !== 'NP') return false;
      } else if (feedScopeTab === 'asia') {
        if (a.region !== 'Asia') return false;
      }

      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.publisher.toLowerCase().includes(q) ||
        (a.countryName || '').toLowerCase().includes(q) ||
        (a.adminRegion || '').toLowerCase().includes(q) ||
        (a.city || '').toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });

    const interestsSet = new Set(interests.map((i) => i.toLowerCase()));
    const tierOrder = (a: NewsArticle): number => {
      if (homeCountryCode === 'GLOBAL') return a.severity === 'Major' ? 1 : 0;
      const cc = (a.countryCode || '').toUpperCase();
      const cityHit =
        Boolean(normCity) &&
        ((a.city || '').toLowerCase().includes(normCity) ||
          (a.affectedCities || []).some((c) => c.toLowerCase().includes(normCity)));
      if (cityHit && (a.localImpactScore ?? 60) >= 45) return 5;
      const regHit =
        Boolean(normRegion) &&
        ((a.adminRegion || '').toLowerCase().includes(normRegion) ||
          (a.affectedRegions || []).some((r) => r.toLowerCase().includes(normRegion)));
      if (regHit) return 4;
      if (cc === homeCountryCode) return 3;
      const isSouthAsiaHome = ['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF'].includes(homeCountryCode);
      if (isSouthAsiaHome && ['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF'].includes(cc)) return 2;
      if (a.severity === 'Major' || a.importanceScore >= 76) return 1;
      return 0;
    };

    const relevance = (a: NewsArticle) =>
      tierOrder(a) * 1000 +
      a.importanceScore +
      (interestsSet.has(a.category.toLowerCase()) ? 24 : 0);

    switch (headlineSort) {
      case 'local-first':
        // Backend already returned strict Local -> Regional -> Country -> Region -> World Major cascade when homeCountryCode is active;
        // retain exact cascade order (or sort by tier + balancedScore).
        if (homeCountryCode === 'GLOBAL') {
          list = [...list].sort(
            (a, b) => (b.balancedScore ?? b.importanceScore) - (a.balancedScore ?? a.importanceScore)
          );
        }
        break;
      case 'balanced':
        list = [...list].sort(
          (a, b) => (b.balancedScore ?? b.importanceScore) - (a.balancedScore ?? a.importanceScore)
        );
        break;
      case 'important':
        list = [...list].sort((a, b) => b.importanceScore - a.importanceScore);
        break;
      case 'relevant':
        list = [...list].sort((a, b) => relevance(b) - relevance(a));
        break;
      case 'latest':
      default:
        list = [...list].sort(
          (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
        break;
    }

    return list.slice(0, 7);
  }, [
    articles,
    selectedPublisher,
    feedScopeTab,
    headlineSort,
    interests,
    homeCountryCode,
    homeAdminRegion,
    homeCity,
    globalQuery,
  ]);

  // 2x2 Regional Monitors: pick 4 distinct countries with active stories in chosen region
  const regionalMonitorTiles = useMemo(() => {
    const targetRegion = monitorRegion.toLowerCase();
    const chosen: Array<{ country: CountryProfile; article: NewsArticle; majorEvents: number }> = [];
    const seenCodes = new Set<string>();

    const eventMajorByCountry = new Map<string, number>();
    for (const ev of events) {
      if (!ev.countryCode || ev.countryCode === 'UN') continue;
      if (ev.severity === 'Major') {
        const key = ev.countryCode.toUpperCase();
        eventMajorByCountry.set(key, (eventMajorByCountry.get(key) || 0) + 1);
      }
    }

    const sortedArticles = [...articles].sort(
      (a, b) => (b.balancedScore ?? b.importanceScore) - (a.balancedScore ?? a.importanceScore)
    );

    for (const art of sortedArticles) {
      const code = art.countryCode?.toUpperCase();
      if (!code || code === 'UN' || code === 'GLOBAL' || seenCodes.has(code)) continue;
      const country = countryMap.get(code);
      if (!country) continue;
      if (targetRegion !== 'all' && country.region.toLowerCase() !== targetRegion) continue;

      seenCodes.add(code);
      chosen.push({
        country,
        article: art,
        majorEvents: eventMajorByCountry.get(code) || 0,
      });
      if (chosen.length >= 4) break;
    }

    return chosen;
  }, [articles, events, countryMap, monitorRegion]);

  // Regional posture counts computed strictly from live events & disasters
  const regionalPosture = useMemo(() => {
    const regionsList = ['Asia', 'Europe', 'America', 'Africa', 'Oceania'] as const;
    return regionsList
      .map((reg) => {
        const regEvents = events.filter((e) => e.region === reg);
        const major = regEvents.filter((e) => e.severity === 'Major').length;
        const moderate = regEvents.filter((e) => e.severity === 'Moderate').length;
        const status = major >= 3 ? 'High Alert' : major >= 1 || moderate >= 3 ? 'Elevated' : 'Nominal';
        return {
          region: reg,
          total: regEvents.length,
          major,
          moderate,
          status,
        };
      })
      .sort((a, b) => b.major - a.major || b.total - a.total);
  }, [events]);

  const fallbackCountry = useMemo(
    () =>
      selectedCountryCode !== 'GLOBAL'
        ? countries.find((c) => c.code === selectedCountryCode)
        : undefined,
    [countries, selectedCountryCode]
  );

  const activeCountry =
    selectedCountryCode === 'GLOBAL' ? null : countryDetails?.country || fallbackCountry || null;

  const leadArticle = liveNewsFeed[0] || articles[0];

  const handleSummarizeArticle = async (article: NewsArticle) => {
    if (aiSummaries[article.id]) return;
    setSummarizingId(article.id);
    try {
      const resp = await fetch('/api/ai/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: article.title,
          description: article.description,
          publisher: article.publisher,
          countryName: article.countryName,
          language: preferredLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Summarization failed');
      setAiSummaries((prev) => ({
        ...prev,
        [article.id]: {
          text: data.summary,
        },
      }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to summarize right now', 'error');
    } finally {
      setSummarizingId(null);
    }
  };

  const leadAiMeta = leadArticle ? aiSummaries[leadArticle.id] : undefined;
  const leadSummary = leadArticle
    ? leadAiMeta?.text || leadArticle.aiSummary || leadArticle.description
    : '';

  const dashboardSocialFeed = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return socialPosts
      .filter((p) => {
        if (socialPlatformTab !== 'ALL' && p.platform !== socialPlatformTab) return false;
        if (!q) return true;
        return (
          p.content.toLowerCase().includes(q) ||
          (p.title || '').toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          (p.countryName || '').toLowerCase().includes(q) ||
          (p.city || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [socialPosts, socialPlatformTab, globalQuery]);

  return (
    <div className="space-y-4">
      {/* Error / Snapshot Banner if needed */}
      {coreError && (
        <div className="px-4 py-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-3">
          <span>{coreError}</span>
          <button
            type="button"
            onClick={() => refreshCoreData()}
            className="px-3 py-1 text-xs font-medium bg-white dark:bg-[#0D1117] border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {isFallbackNews && (
        <div className="px-4 py-2 bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
          <span>
            Some external feeds are temporarily unreachable from this environment; showing live streams alongside labelled reference entries.
          </span>
          <button
            type="button"
            onClick={() => refreshCoreData()}
            disabled={loadingCore}
            className="inline-flex items-center gap-1 font-medium underline shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loadingCore ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}

      {/* TOP STAGE: GLOBAL SITUATION INTERACTIVE MAP + FLOATING LAYERS */}
      <WorldEventsMap heightClass="h-[340px] sm:h-[430px] lg:h-[490px]" compact cockpitMode />

      {/* BOTTOM DOCK: 3-COLUMN CLEAN WHITE INTELLIGENCE PANELS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* DOCK 1 (5 cols): Live News — Multi-Publisher Visual Desk */}
        <section className="xl:col-span-5 bg-white dark:bg-[#0D1117] border border-slate-200/90 dark:border-[#1E2633] rounded-xl shadow-xs flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-[#1E2633] bg-white dark:bg-[#0B0F15] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-display">
                Live News
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                · {articles.length} stories
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <select
                aria-label="Sort headlines"
                value={headlineSort}
                onChange={(e) => setHeadlineSort(e.target.value as typeof headlineSort)}
                className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="local-first">Local-First → World</option>
                <option value="balanced">Balanced Global</option>
                <option value="latest">Latest</option>
                <option value="important">Most Important</option>
                <option value="relevant">Most Relevant</option>
              </select>
              <button
                type="button"
                onClick={() => setActivePage('headlines')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View All
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Scope Tabs: For You · Local · Nepal · Asia · World */}
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-[#1E2633] bg-white dark:bg-[#0B0F15] flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['for-you', 'For You'],
                ['local', homeCity ? `Local: ${homeCity}` : homeAdminRegion ? `Local: ${homeAdminRegion}` : 'Local'],
                ['nepal', 'Nepal'],
                ['asia', 'Asia'],
                ['world', 'World'],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setFeedScopeTab(tabId)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  feedScopeTab === tabId
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C26]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Publisher Filter Tabs (Clean Blue Active State) */}
          <div className="px-3 py-2 border-b border-slate-100 dark:border-[#1E2633] bg-slate-50/60 dark:bg-[#0A0E14] flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedPublisher('ALL')}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedPublisher === 'ALL'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#161C26]'
              }`}
            >
              All Sources
            </button>
            {publisherTabs.map((pub) => {
              const active = selectedPublisher === pub;
              return (
                <button
                  key={pub}
                  type="button"
                  onClick={() => setSelectedPublisher(pub)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#161C26]'
                  }`}
                >
                  {pub}
                </button>
              );
            })}
          </div>

          {/* Broadcast Visual Feed */}
          <div className="p-3.5 flex-1 flex flex-col gap-3">
            {loadingCore && articles.length === 0 ? (
              <div className="space-y-3 animate-pulse flex-1">
                <div className="h-52 bg-slate-100 dark:bg-[#161C26] rounded-lg" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-32 bg-slate-100 dark:bg-[#161C26] rounded-lg" />
                  <div className="h-32 bg-slate-100 dark:bg-[#161C26] rounded-lg" />
                </div>
              </div>
            ) : liveNewsFeed.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
                {feedScopeTab === 'local' && homeCountryCode === 'GLOBAL' ? (
                  <>
                    <p>Select your Country, Province/State, and City from the header location picker or Settings to filter Local news.</p>
                    <button
                      type="button"
                      onClick={() => setActivePage('settings')}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium cursor-pointer"
                    >
                      Set Focus Location
                    </button>
                  </>
                ) : (
                  <>
                    <p>
                      {feedScopeTab === 'local'
                        ? 'No direct local RSS matches found for this locality yet; provincial/national policy streams or GDELT discovery may carry related coverage in Headlines.'
                        : 'No headlines match this filter. Reset search or select All Sources.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPublisher('ALL');
                        setFeedScopeTab('for-you');
                      }}
                      className="px-3 py-1.5 bg-slate-900 dark:bg-slate-800 text-white rounded-lg text-xs font-medium cursor-pointer"
                    >
                      Show For You Feed
                    </button>
                  </>
                )}
              </div>
            ) : (
              <>
                {/* Lead Story Card */}
                {(() => {
                  const lead = liveNewsFeed[0];
                  const country = lead.countryCode ? countryMap.get(lead.countryCode.toUpperCase()) : undefined;
                  const saved = isArticleSaved(lead.id);
                  return (
                    <article className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-[#242C3A] bg-slate-900">
                      <div className="relative h-52 w-full">
                        <ArticleThumbnail
                          src={lead.imageUrl}
                          alt={lead.title}
                          category={lead.category}
                          className="w-full h-full rounded-none border-0"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-black/15 pointer-events-none" />

                        {/* Top Overlay Metadata */}
                        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white/90 dark:bg-black/75 backdrop-blur-xs text-xs font-medium text-slate-900 dark:text-slate-100 rounded-md shadow-xs">
                            {lead.countryCode && lead.countryCode !== 'UN' ? (
                              <button
                                type="button"
                                onClick={() => openCountryNews(lead.countryCode!)}
                                className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer"
                              >
                                {country?.flag && <span>{country.flag}</span>}
                                <span>{lead.countryName || lead.countryCode}</span>
                              </button>
                            ) : (
                              <span>Global</span>
                            )}
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-slate-300">{lead.category}</span>
                          </div>
                          <span className="px-2 py-0.5 bg-blue-600 text-white text-[11px] font-mono font-medium rounded-md shadow-xs">
                            {formatRelativeTime(lead.publishedAt)}
                          </span>
                        </div>

                        {/* Bottom Lead Headline & Actions */}
                        <div className="absolute bottom-0 inset-x-0 p-3.5">
                          <a
                            href={lead.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm sm:text-base font-bold text-white hover:text-blue-200 leading-snug line-clamp-2 block"
                          >
                            {lead.title}
                          </a>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                            <span className="font-medium truncate">
                              {lead.publisher}
                              {lead.city ? ` · ${lead.city}` : lead.adminRegion ? ` · ${lead.adminRegion}` : ''}
                              {lead.corroborationCount && lead.corroborationCount > 1
                                ? ` · ${lead.corroborationCount} sources`
                                : lead.reportingType && lead.reportingType !== 'original'
                                ? ` · ${lead.reportingType}`
                                : ''}
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleSummarizeArticle(lead)}
                                disabled={summarizingId === lead.id}
                                className="inline-flex items-center gap-1 hover:text-blue-200 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                {summarizingId === lead.id ? 'Analyzing...' : 'AI Brief'}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleSaveArticle(lead)}
                                className={`inline-flex items-center gap-1 cursor-pointer ${
                                  saved ? 'text-blue-300 font-semibold' : 'hover:text-white'
                                }`}
                              >
                                <Bookmark className="w-3 h-3" />
                                {saved ? 'Saved' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={() => shareArticle(lead)}
                                className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                              >
                                <Share2 className="w-3 h-3" />
                                Share
                              </button>
                              <a
                                href={lead.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-200 hover:underline"
                              >
                                Source
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })()}

                {/* Secondary 2 Broadcast Visual Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                  {liveNewsFeed.slice(1, 3).map((art) => {
                    const country = art.countryCode ? countryMap.get(art.countryCode.toUpperCase()) : undefined;
                    return (
                      <article
                        key={art.id}
                        className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-[#242C3A] bg-slate-900 min-h-[132px]"
                      >
                        <ArticleThumbnail
                          src={art.imageUrl}
                          alt={art.title}
                          category={art.category}
                          className="w-full h-full min-h-[132px] rounded-none border-0"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-black/15 pointer-events-none" />
                        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                          {art.countryCode && art.countryCode !== 'UN' ? (
                            <button
                              type="button"
                              onClick={() => openCountryNews(art.countryCode!)}
                              className="px-2 py-0.5 bg-white/90 dark:bg-black/75 text-[11px] font-medium text-slate-900 dark:text-slate-100 rounded-md hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer truncate"
                            >
                              {country?.flag} {art.countryName || art.countryCode}
                            </button>
                          ) : (
                            <span className="px-2 py-0.5 bg-white/90 dark:bg-black/75 text-[11px] text-slate-900 dark:text-slate-200 rounded-md">
                              Global
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-white bg-black/55 px-1.5 py-0.5 rounded-md">
                            {formatRelativeTime(art.publishedAt)}
                          </span>
                        </div>

                        <div className="absolute bottom-0 inset-x-0 p-2.5">
                          <a
                            href={art.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-white hover:text-blue-200 leading-snug line-clamp-2 block"
                          >
                            {art.title}
                          </a>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
                            <span className="truncate">
                              {art.feedTierLabel ? `${art.feedTierLabel} · ` : ''}
                              {art.publisher}
                            </span>
                            <a
                              href={art.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-200 hover:underline shrink-0 ml-2"
                            >
                              Open
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Prioritized Dispatch Queue: Local -> Regional -> Country -> World Major */}
                {liveNewsFeed.length > 3 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-[#1E2633] divide-y divide-slate-100 dark:divide-[#171E29]">
                    {liveNewsFeed.slice(3, 7).map((art) => (
                      <a
                        key={art.id}
                        href={art.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 first:pt-1 last:pb-0 flex items-start justify-between gap-3 group"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
                            {art.feedTierLabel || art.countryName || 'Global'} ·{' '}
                            <span className="text-slate-500 dark:text-slate-400 font-normal">
                              {art.publisher}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-1">
                            {art.title}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0 pt-0.5">
                          {formatRelativeTime(art.publishedAt)}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* DOCK 2 (4 cols): Regional Monitors — 2x2 Visual Country Dispatch Grid */}
        <section className="xl:col-span-4 bg-white dark:bg-[#0D1117] border border-slate-200/90 dark:border-[#1E2633] rounded-xl shadow-xs flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-[#1E2633] bg-white dark:bg-[#0B0F15] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-display">
              Regional Monitors
            </h2>
            <button
              type="button"
              onClick={() => setActivePage('countries')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Countries
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Region Filter Tabs */}
          <div className="px-3 py-2 border-b border-slate-100 dark:border-[#1E2633] bg-slate-50/60 dark:bg-[#0A0E14] flex items-center gap-1.5 overflow-x-auto">
            {MONITOR_REGIONS.map((reg) => {
              const active = monitorRegion === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setMonitorRegion(reg)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#161C26]'
                  }`}
                >
                  {reg}
                </button>
              );
            })}
          </div>

          {/* 2x2 Visual Country Feed Grid */}
          <div className="p-3.5 flex-1 grid grid-cols-2 gap-3">
            {regionalMonitorTiles.length === 0 ? (
              <div className="col-span-2 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                <p>No active country feeds found in {monitorRegion}.</p>
                <button
                  type="button"
                  onClick={() => setMonitorRegion('All')}
                  className="mt-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs cursor-pointer"
                >
                  Show All Regions
                </button>
              </div>
            ) : (
              regionalMonitorTiles.map(({ country, article, majorEvents }) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => openCountryNews(country.code)}
                  className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-[#242C3A] bg-slate-900 text-left group min-h-[144px] sm:min-h-[168px] cursor-pointer"
                >
                  <ArticleThumbnail
                    src={article.imageUrl}
                    alt={article.title}
                    category={article.category}
                    className="w-full h-full min-h-[144px] sm:min-h-[168px] rounded-none border-0 group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-black/15 pointer-events-none" />

                  {/* Top Corner City / Country Label */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                    <span className="px-2 py-0.5 bg-white/92 dark:bg-black/75 text-[11px] font-medium text-slate-900 dark:text-white rounded-md truncate shadow-xs">
                      {country.flag} {country.capital}
                    </span>
                    {majorEvents > 0 && (
                      <span className="px-1.5 py-0.5 bg-red-600 text-white text-[10px] font-mono font-semibold rounded-md shrink-0">
                        {majorEvents} Alert
                      </span>
                    )}
                  </div>

                  {/* Bottom Local Headline & Click Hint */}
                  <div className="absolute bottom-0 inset-x-0 p-2.5">
                    <div className="text-xs font-semibold text-white group-hover:text-blue-200 leading-snug line-clamp-2">
                      {article.title}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
                      <span className="truncate">{country.name}</span>
                      <span className="text-blue-200 shrink-0 ml-1">Open →</span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        {/* DOCK 3 (3 cols): AI Insights + Selected Country / Regional Posture */}
        <div className="xl:col-span-3 flex flex-col gap-4">
          {/* Top Right Card: AI Insights */}
          <section className="bg-white dark:bg-[#0D1117] border border-slate-200/90 dark:border-[#1E2633] rounded-xl shadow-xs flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-[#1E2633] bg-white dark:bg-[#0B0F15] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-display">
                  AI Insights
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('ai-assistant')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ask AI
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  World Brief · {leadArticle?.countryName || 'Global'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
                {leadSummary ||
                  'Live intelligence is synchronizing across international RSS, GDELT, USGS, and GDACS sources.'}
              </p>

              <div className="flex items-center justify-between gap-2 pt-1">
                {leadArticle && (
                  <button
                    type="button"
                    onClick={() => handleSummarizeArticle(leadArticle)}
                    disabled={summarizingId === leadArticle.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {summarizingId === leadArticle.id ? 'Generating...' : 'AI Brief'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActivePage('future-outlook')}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                >
                  Future Outlook →
                </button>
              </div>
            </div>
          </section>

          {/* Bottom Right Card: Selected Country or Regional Overview */}
          <section className="bg-white dark:bg-[#0D1117] border border-slate-200/90 dark:border-[#1E2633] rounded-xl shadow-xs flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-[#1E2633] bg-white dark:bg-[#0B0F15] flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-display">
                {activeCountry ? 'Selected Country' : 'Regional Overview'}
              </h2>
              {activeCountry ? (
                <button
                  type="button"
                  onClick={() => selectCountry('GLOBAL', false)}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActivePage('statistics')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Statistics
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeCountry ? (
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl leading-none select-none">{activeCountry.flag}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {activeCountry.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {activeCountry.continent} · Capital: {activeCountry.capital}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-100 dark:border-[#1E2633] text-xs">
                    <div>
                      <div className="text-slate-400 dark:text-slate-500">Population</div>
                      <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {activeCountry.population.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 dark:text-slate-500">Weather</div>
                      <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white flex items-center gap-1 mt-0.5">
                        <CloudSun className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        {countryDetails?.weather ? `${countryDetails.weather.temperature}°C` : 'Loading...'}
                      </div>
                    </div>
                  </div>

                  <NearbyServicePanel
                    variant="compact"
                    country={activeCountry}
                    detectedLocation={detectedLocation}
                    onDetectGps={detectGpsCountry}
                  />

                  {countryDetails?.headlines?.[0] && (
                    <div>
                      <div className="text-xs text-slate-400 dark:text-slate-500 mb-1">
                        Latest Local Headline
                      </div>
                      <a
                        href={countryDetails.headlines[0].url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 line-clamp-2"
                      >
                        {countryDetails.headlines[0].title}
                      </a>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openCountryNews(activeCountry.code)}
                  className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Open Country News & Publishers
                </button>
              </div>
            ) : (
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                {/* Active Regional Status Grid */}
                <div className="space-y-2">
                  {regionalPosture.slice(0, 3).map((item) => (
                    <button
                      key={item.region}
                      type="button"
                      onClick={() => setMonitorRegion(item.region)}
                      className="w-full p-2.5 bg-slate-50/80 dark:bg-[#11161F] border border-slate-200/80 dark:border-[#242C3A] hover:border-blue-400 dark:hover:border-blue-500/60 rounded-lg text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.region}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            item.status === 'High Alert'
                              ? 'text-red-600 dark:text-red-400'
                              : item.status === 'Elevated'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span>{item.major} Major</span>
                        <span>·</span>
                        <span>{item.moderate} Moderate</span>
                        <span>·</span>
                        <span>{item.total} Total</span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Nearby Service Local Emergency Numbers */}
                <NearbyServicePanel
                  variant="compact"
                  country={
                    detectedLocation
                      ? countryMap.get(detectedLocation.countryCode.toUpperCase()) || null
                      : null
                  }
                  detectedLocation={detectedLocation}
                  onDetectGps={detectGpsCountry}
                />

                {/* Selected Event Quick Line + Honest Coverage Transparency */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E2633] space-y-2">
                  {selectedEvent && (
                    <button
                      type="button"
                      onClick={() => focusOnMap(selectedEvent.lat, selectedEvent.lng, 5, false)}
                      className="w-full flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        <span className="truncate">{selectedEvent.title}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {disasters.length} Alerts
                      </span>
                    </button>
                  )}

                  {coverage && (
                    <div
                      className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400"
                      title={coverage.limitationsNote}
                    >
                      <span className="flex items-center gap-1">
                        <Globe2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        {coverage.countriesWithArticles} countries
                      </span>
                      <span className="flex items-center gap-1">
                        <Languages className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        {coverage.languagesAvailable.length} langs
                      </span>
                      <button
                        type="button"
                        onClick={() => setActivePage('sources')}
                        className="flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5 text-slate-400" />
                        {coverage.healthyPublishersCount}/{coverage.activePublishersCount} feeds
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* LIVE X, FACEBOOK & MULTI-PLATFORM SOCIAL INTELLIGENCE PULSE */}
      <section className="bg-white dark:bg-[#0D1117] border border-slate-200/90 dark:border-[#1E2633] rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-[#1E2633] bg-white dark:bg-[#0B0F15] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-display">
              X, Facebook &amp; Social Media Pulse
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
              · {socialPlatformCounts.ALL ?? socialPosts.length} dispatches
            </span>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto">
            {(
              [
                ['ALL', 'All'],
                ['x', 'X'],
                ['facebook', 'Facebook'],
                ['bluesky', 'Bluesky'],
                ['mastodon', 'Mastodon'],
                ['telegram', 'Telegram'],
                ['youtube', 'YouTube'],
                ['reddit', 'Reddit'],
              ] as const
            ).map(([platId, label]) => {
              const active = socialPlatformTab === platId;
              const count = socialPlatformCounts[platId] ?? 0;
              return (
                <button
                  key={platId}
                  type="button"
                  onClick={() => setSocialPlatformTab(platId)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C26]'
                  }`}
                >
                  {platId !== 'ALL' && <PlatformBadgeIcon platform={platId} className="w-3 h-3" />}
                  <span>{label}</span>
                  <span
                    className={`font-mono tabular-nums text-[10px] ${
                      active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => refreshSocialFeed(true)}
              disabled={loadingSocial}
              aria-label="Refresh social pulse"
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSocial ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setActivePage('social')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Social Hub
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-4">
          {loadingSocial && socialPosts.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-32 bg-slate-100 dark:bg-[#161C26] rounded-lg" />
              ))}
            </div>
          ) : dashboardSocialFeed.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No social posts matched this platform filter. Try All or switch location focus.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {dashboardSocialFeed.map((post) => (
                <article
                  key={post.id}
                  className="p-3 bg-slate-50/70 dark:bg-[#11161F] border border-slate-200/80 dark:border-[#242C3A] rounded-lg flex flex-col justify-between gap-2.5 hover:border-blue-400 dark:hover:border-blue-500/60 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">
                        <PlatformBadgeIcon platform={post.platform} className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{post.authorName}</span>
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatRelativeTime(post.publishedAt)}
                      </span>
                    </div>

                    <div className="text-[11px] text-blue-600 dark:text-blue-400 font-medium truncate">
                      {post.feedTierLabel || post.platformLabel} ·{' '}
                      <span className="text-slate-500 dark:text-slate-400 font-normal">
                        {post.platformLabel}
                      </span>
                    </div>

                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 leading-snug line-clamp-3 block"
                    >
                      {post.title || post.content}
                    </a>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-[#1E2633] text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate font-mono tabular-nums">
                      {post.metrics?.likes
                        ? `${post.metrics.likes.toLocaleString()} likes`
                        : post.metrics?.views
                        ? `${post.metrics.views.toLocaleString()} views`
                        : post.authorHandle}
                    </span>
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
