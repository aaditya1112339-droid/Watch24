import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Globe2,
  Plus,
  Radar,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useWatch24 } from '../context/Watch24Context';
import type {
  AdminLogEntry,
  Advertisement,
  ApiLogEntry,
  CategoryRecord,
  ContentReport,
  NewsScope,
  NewsSourceRecord,
  PublisherRecord,
  RankingWeightsConfig,
  SearchTestCaseResult,
  UserProfile,
} from '../types/watch24';

interface AdminOverview {
  users: UserProfile[];
  categories: CategoryRecord[];
  newsSources: NewsSourceRecord[];
  publishers: PublisherRecord[];
  advertisements: Advertisement[];
  reports: ContentReport[];
  apiLogs: ApiLogEntry[];
  failedApiLogs: ApiLogEntry[];
  adminLogs: AdminLogEntry[];
  settings: {
    fetchIntervalMinutes: number;
    enableAiClassification: boolean;
    retentionDays: number;
    geminiConfigured: boolean;
    groqBackupConfigured?: boolean;
    openrouterBackupConfigured?: boolean;
    cloudflareBackupConfigured?: boolean;
    guardianKeyConfigured: boolean;
  };
}

interface SearchSuiteReport {
  runAt: string;
  passedCount: number;
  totalCount: number;
  results: SearchTestCaseResult[];
}

export const AdminDashboardPage: React.FC = () => {
  const { token, user, coverage, countries, setAuthModalOpen, setActivePage, pushToast, refreshCoreData } =
    useWatch24();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'publishers' | 'ranking' | 'search-suite' | 'sources' | 'categories' | 'ads' | 'reports' | 'users' | 'logs'
  >('publishers');

  const [rankingWeights, setRankingWeights] = useState<RankingWeightsConfig>({
    geographic: 0.35,
    topic: 0.2,
    freshness: 0.15,
    quality: 0.15,
    localImpact: 0.1,
    corroboration: 0.05,
  });
  const [savingWeights, setSavingWeights] = useState(false);

  // New Publisher Form
  const [pubName, setPubName] = useState('');
  const [pubCountryCode, setPubCountryCode] = useState('BR');
  const [pubRegion, setPubRegion] = useState<PublisherRecord['region']>('America');
  const [pubScope, setPubScope] = useState<NewsScope>('national');
  const [pubCity, setPubCity] = useState('');
  const [pubLang, setPubLang] = useState('pt');
  const [pubLangName, setPubLangName] = useState('Portuguese');
  const [pubFeedUrl, setPubFeedUrl] = useState('https://');
  const [pubReliability, setPubReliability] = useState(85);
  const [pubRestrictions, setPubRestrictions] = useState('Public RSS');

  // Search Suite State
  const [suiteReport, setSuiteReport] = useState<SearchSuiteReport | null>(null);
  const [runningSuite, setRunningSuite] = useState(false);

  // New Ad Form
  const [adTitle, setAdTitle] = useState('');
  const [adSponsor, setAdSponsor] = useState('');
  const [adDesc, setAdDesc] = useState('');
  const [adUrl, setAdUrl] = useState('https://');
  const [adPlacement, setAdPlacement] = useState<'sidebar' | 'feed' | 'banner'>('sidebar');

  const loadOverview = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    setLoadingOverview(true);
    try {
      const [overviewResp, weightsResp] = await Promise.all([
        fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/admin/ranking-weights', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (overviewResp.ok) {
        setOverview(await overviewResp.json());
      }
      if (weightsResp.ok) {
        const wData = await weightsResp.json();
        if (wData.weights) setRankingWeights(wData.weights);
      }
    } finally {
      setLoadingOverview(false);
    }
  }, [token, user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveRankingWeights = async (overrideWeights?: RankingWeightsConfig) => {
    if (!token) return;
    setSavingWeights(true);
    try {
      const payload = overrideWeights || rankingWeights;
      const resp = await fetch('/api/admin/ranking-weights', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to update ranking weights');
      if (data.weights) setRankingWeights(data.weights);
      pushToast('Ranking weights normalized and saved', 'success');
      loadOverview();
      refreshCoreData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save weights', 'error');
    } finally {
      setSavingWeights(false);
    }
  };

  const handleAddPublisher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const countryObj = countries.find((c) => c.code.toUpperCase() === pubCountryCode.toUpperCase());
    const resp = await fetch('/api/admin/publishers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: pubName,
        countryCode: pubCountryCode,
        countryName: countryObj?.name || pubCountryCode,
        region: pubRegion,
        scope: pubScope,
        city: pubCity || undefined,
        language: pubLang,
        languageName: pubLangName,
        feedType: 'rss',
        feedUrl: pubFeedUrl,
        reliabilityScore: pubReliability,
        accessRestrictions: pubRestrictions,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      pushToast(data.error || 'Failed to add publisher', 'error');
      return;
    }
    setPubName('');
    setPubCity('');
    setPubFeedUrl('https://');
    pushToast(`Added publisher ${data.publisher.name}`, 'success');
    loadOverview();
    refreshCoreData();
  };

  const handleTogglePublisher = async (pub: PublisherRecord) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/publishers/${encodeURIComponent(pub.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled: !pub.enabled }),
    });
    if (resp.ok) {
      pushToast(`${pub.name} ${!pub.enabled ? 'enabled' : 'disabled'}`, 'success');
      loadOverview();
      refreshCoreData();
    }
  };

  const handleDeletePublisher = async (id: string) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/publishers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      pushToast('Publisher removed from directory', 'info');
      loadOverview();
      refreshCoreData();
    }
  };

  const handleRunSearchSuite = async () => {
    setRunningSuite(true);
    try {
      const resp = await fetch('/api/search/run-suite', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Search quality test run failed');
      setSuiteReport(data);
      pushToast(`Search quality suite: ${data.passedCount}/${data.totalCount} checks passed`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to execute suite', 'error');
    } finally {
      setRunningSuite(false);
    }
  };

  const handleToggleSource = async (src: NewsSourceRecord) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/sources/${encodeURIComponent(src.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled: !src.enabled }),
    });
    if (resp.ok) {
      pushToast(`${src.name} ${!src.enabled ? 'enabled' : 'disabled'}`, 'success');
      loadOverview();
    }
  };

  const handleToggleCategory = async (cat: CategoryRecord) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled: !cat.enabled }),
    });
    if (resp.ok) {
      pushToast(`Category ${cat.name} updated`, 'success');
      loadOverview();
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const resp = await fetch('/api/admin/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: adTitle,
        sponsor: adSponsor,
        description: adDesc,
        targetUrl: adUrl,
        placement: adPlacement,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      pushToast(data.error || 'Failed to add advertisement', 'error');
      return;
    }
    setAdTitle('');
    setAdSponsor('');
    setAdDesc('');
    setAdUrl('https://');
    pushToast('Advertisement added', 'success');
    loadOverview();
    refreshCoreData();
  };

  const handleToggleAd = async (ad: Advertisement) => {
    if (!token) return;
    await fetch(`/api/admin/ads/${encodeURIComponent(ad.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: !ad.active }),
    });
    loadOverview();
    refreshCoreData();
  };

  const handleDeleteAd = async (adId: string) => {
    if (!token) return;
    await fetch(`/api/admin/ads/${encodeURIComponent(adId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    pushToast('Advertisement removed', 'info');
    loadOverview();
    refreshCoreData();
  };

  const handleReportStatus = async (repId: string, status: 'resolved' | 'dismissed') => {
    if (!token) return;
    await fetch(`/api/admin/reports/${encodeURIComponent(repId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    loadOverview();
  };

  const handleManualCollection = async () => {
    if (!token) return;
    const resp = await fetch('/api/news/refresh', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      pushToast('Live collection cycle completed', 'success');
      loadOverview();
      refreshCoreData();
    }
  };

  // RBAC Gate: Admins sign in through the exact same Sign-In modal used by regular users
  if (!token || user?.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto mt-10 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Access Restricted
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              You do not have permission to view this section.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="flex-1 py-2.5 px-4 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Watch24 Admin Console</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Signed in as {user.email} · Configure global publishers without code changes, test multilingual search quality, and monitor sources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePage('sources')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-100 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Radar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Sources & Discovery Monitor
          </button>
          <button
            type="button"
            onClick={handleManualCollection}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Run Collection Cycle
          </button>
        </div>
      </div>

      {loadingOverview && !overview ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-sm text-slate-500 dark:text-slate-400">
          Loading admin metrics...
        </div>
      ) : overview ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Global Publishers</div>
              <div className="text-xl font-bold font-mono tabular-nums text-blue-500 mt-1">
                {overview.publishers.filter((p) => p.enabled).length} / {overview.publishers.length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Registered Users</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {overview.users.length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Active Ads</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {overview.advertisements.filter((a) => a.active).length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Open Reports</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-500 mt-1">
                {overview.reports.filter((r) => r.status === 'open').length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Failed API Calls</div>
              <div className="text-xl font-bold font-mono tabular-nums text-red-500 mt-1">
                {overview.failedApiLogs.length}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
            {(
              [
                ['publishers', 'Publisher Directory'],
                ['ranking', 'Ranking Weights'],
                ['search-suite', 'Search Quality & Coverage'],
                ['sources', 'Core Feeds'],
                ['categories', 'Categories'],
                ['ads', 'Advertisements'],
                ['reports', 'Reports'],
                ['users', 'Users'],
                ['logs', 'API & Audit Logs'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  activeTab === id
                    ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'ranking' && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 max-w-3xl">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-blue-500" />
                    Location-Aware News Ranking Weights
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure ranking factor weights. Server automatically normalizes factors so they sum to 100%.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSaveRankingWeights({
                      geographic: 0.35,
                      topic: 0.2,
                      freshness: 0.15,
                      quality: 0.15,
                      localImpact: 0.1,
                      corroboration: 0.05,
                    })
                  }
                  disabled={savingWeights}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Reset Default (35/20/15/15/10/5)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    ['geographic', 'Geographic Relevance'],
                    ['topic', 'Topic Relevance'],
                    ['freshness', 'Freshness & Recency'],
                    ['quality', 'Publisher Quality & Diversity'],
                    ['localImpact', 'Local Impact (incl. Policy Effects)'],
                    ['corroboration', 'Independent Corroboration'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{label}</span>
                      <span className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                        {Math.round(rankingWeights[key] * 100)}% ({rankingWeights[key].toFixed(2)})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.8}
                      step={0.01}
                      aria-label={label}
                      value={rankingWeights[key]}
                      onChange={(e) =>
                        setRankingWeights((prev) => ({
                          ...prev,
                          [key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={savingWeights}
                  onClick={() => handleSaveRankingWeights()}
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingWeights ? 'Saving...' : 'Save & Normalize Ranking Weights'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'publishers' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Add Publisher Form */}
              <form
                onSubmit={handleAddPublisher}
                className="xl:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-blue-500" />
                  Add Country / Local Publisher
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Register new national, regional, or city RSS publishers dynamically without changing code.
                </p>

                <input
                  type="text"
                  required
                  value={pubName}
                  onChange={(e) => setPubName(e.target.value)}
                  placeholder="Publisher Name (e.g. Folha de S.Paulo)"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pubCountryCode}
                    onChange={(e) => setPubCountryCode(e.target.value.toUpperCase())}
                    placeholder="Country Code (e.g. BR, KE)"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                  <select
                    aria-label="Region"
                    value={pubRegion}
                    onChange={(e) => setPubRegion(e.target.value as PublisherRecord['region'])}
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Asia">Asia</option>
                    <option value="Europe">Europe</option>
                    <option value="America">America</option>
                    <option value="Africa">Africa</option>
                    <option value="Oceania">Oceania</option>
                    <option value="Global">Global</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Publisher scope"
                    value={pubScope}
                    onChange={(e) => setPubScope(e.target.value as NewsScope)}
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="national">National</option>
                    <option value="regional">Regional</option>
                    <option value="local">Local City</option>
                    <option value="global">Global</option>
                  </select>
                  <input
                    type="text"
                    value={pubCity}
                    onChange={(e) => setPubCity(e.target.value)}
                    placeholder="City (optional)"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={pubLang}
                    onChange={(e) => setPubLang(e.target.value.toLowerCase())}
                    placeholder="Lang ISO (e.g. pt, sw)"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                  <input
                    type="text"
                    required
                    value={pubLangName}
                    onChange={(e) => setPubLangName(e.target.value)}
                    placeholder="Language Name"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                <input
                  type="url"
                  required
                  value={pubFeedUrl}
                  onChange={(e) => setPubFeedUrl(e.target.value)}
                  placeholder="https://example.com/rss.xml"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={pubReliability}
                    onChange={(e) => setPubReliability(Number(e.target.value))}
                    placeholder="Reliability (10-100)"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                  <input
                    type="text"
                    value={pubRestrictions}
                    onChange={(e) => setPubRestrictions(e.target.value)}
                    placeholder="Access (e.g. Public RSS)"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  Save Publisher to Directory
                </button>
              </form>

              {/* Publishers Table */}
              <div className="xl:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Publisher</th>
                      <th className="px-4 py-3 font-semibold">Country / Scope</th>
                      <th className="px-4 py-3 font-semibold">Language</th>
                      <th className="px-4 py-3 font-semibold">Trust</th>
                      <th className="px-4 py-3 font-semibold">Health</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.publishers.map((pub) => (
                      <tr key={pub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{pub.name}</div>
                          <div className="text-[11px] font-mono text-slate-400 truncate max-w-[230px]">
                            {pub.feedUrl}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          <span className="font-mono font-semibold">{pub.countryCode}</span> · {pub.scope}
                          {pub.city ? ` (${pub.city})` : ''}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{pub.languageName}</td>
                        <td className="px-4 py-3 font-mono text-blue-600 dark:text-blue-400">
                          {pub.reliabilityScore}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              pub.lastStatus === 'ok'
                                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                : pub.lastStatus === 'error'
                                ? 'text-red-500 font-medium'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {pub.lastStatus} ({pub.articleCount})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleTogglePublisher(pub)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium mr-1.5 cursor-pointer ${
                              pub.enabled
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {pub.enabled ? 'Enabled' : 'Disabled'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePublisher(pub.id)}
                            aria-label={`Remove ${pub.name}`}
                            className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer inline-flex align-middle"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'search-suite' && (
            <div className="space-y-6">
              {/* Coverage Breakdown */}
              {coverage && (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Globe2 className="w-4 h-4 text-blue-500" />
                      Global Coverage Transparency
                    </h2>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {coverage.countriesWithPublishers} publisher nations · {coverage.countriesWithArticles} active article countries
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
                    {Object.entries(coverage.regionalDistribution).map(([region, count]) => (
                      <div
                        key={region}
                        className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg"
                      >
                        <div className="text-slate-500 dark:text-slate-400">{region}</div>
                        <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                          {count}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg p-3">
                    {coverage.limitationsNote}
                  </p>
                </div>
              )}

              {/* Global Search Testing Suite */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-blue-500" />
                      Global Multilingual Search Quality Suite
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Verifies public figures, local politics, local economies, regional disasters, non-English native topics, and international tech.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunSearchSuite}
                    disabled={runningSuite}
                    className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {runningSuite ? 'Running Live Suite...' : 'Run 6-Category Search Suite'}
                  </button>
                </div>

                {suiteReport && (
                  <div className="space-y-3">
                    <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      Result: <strong className="text-blue-500">{suiteReport.passedCount} / {suiteReport.totalCount}</strong> checks passed · Run at{' '}
                      {new Date(suiteReport.runAt).toLocaleTimeString()}
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      {suiteReport.results.map((r) => (
                        <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              {r.passed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                              )}
                              <span className="font-semibold text-slate-900 dark:text-white">{r.category}</span>
                              <span className="text-slate-400">·</span>
                              <span className="font-mono text-blue-600 dark:text-blue-400">"{r.query}"</span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {r.targetCountry} ({r.languageHint})
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              {r.topMatchTitle ? (
                                <span>
                                  Top hit: <strong>{r.topMatchTitle}</strong> ({r.topMatchCountry || 'Global'})
                                </span>
                              ) : (
                                <span>{r.notes}</span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              Expanded aliases: {r.expandedTerms.slice(0, 6).join(', ')}
                            </div>
                          </div>
                          <div className="text-xs font-mono shrink-0 text-slate-500 dark:text-slate-400">
                            {r.matchedCount} matches
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'sources' && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Last Fetch</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.newsSources.map((src) => (
                    <tr key={src.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{src.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate max-w-md">{src.url}</div>
                      </td>
                      <td className="px-4 py-3 uppercase font-mono text-slate-600 dark:text-slate-300">{src.type}</td>
                      <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400">
                        {src.lastFetchedAt ? new Date(src.lastFetchedAt).toLocaleTimeString() : 'Never'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            src.lastStatus === 'ok'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : src.lastStatus === 'error'
                              ? 'text-red-500 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {src.lastStatus} ({src.errorCount} errs)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleSource(src)}
                          className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                            src.enabled
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {src.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {overview.categories.map((cat) => (
                <div key={cat.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{cat.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{cat.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      cat.enabled
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cat.enabled ? 'Active' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'ads' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateAd}
                className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-blue-500" />
                  Create Advertisement / Sponsor Slot
                </h2>
                <input
                  type="text"
                  required
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  placeholder="Campaign Title"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={adSponsor}
                  onChange={(e) => setAdSponsor(e.target.value)}
                  placeholder="Sponsor Name"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <textarea
                  value={adDesc}
                  onChange={(e) => setAdDesc(e.target.value)}
                  placeholder="Short description..."
                  rows={2}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <input
                  type="url"
                  required
                  value={adUrl}
                  onChange={(e) => setAdUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <select
                  aria-label="Ad placement"
                  value={adPlacement}
                  onChange={(e) => setAdPlacement(e.target.value as 'sidebar' | 'feed' | 'banner')}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="sidebar">Sidebar Partner Slot</option>
                  <option value="feed">Feed Slot</option>
                  <option value="banner">Banner Slot</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  Publish Advertisement
                </button>
              </form>

              <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {overview.advertisements.map((ad) => (
                  <div key={ad.id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {ad.sponsor} · {ad.placement} · <span className="font-mono">{ad.clicks} clicks</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{ad.title}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{ad.description}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleAd(ad)}
                        className={`px-3 py-1 text-xs rounded-md cursor-pointer ${
                          ad.active
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {ad.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAd(ad.id)}
                        aria-label="Delete ad"
                        className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {overview.reports.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No content reports submitted yet.
                </div>
              ) : (
                overview.reports.map((rep) => (
                  <div key={rep.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {rep.targetType} · Status: <strong>{rep.status}</strong> · Reporter: {rep.reporterEmail}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{rep.targetTitle}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">{rep.reason}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReportStatus(rep.id, 'resolved')}
                        className="px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded-md cursor-pointer"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportStatus(rep.id, 'dismissed')}
                        className="px-3 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              {overview.users.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No registered user accounts yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Name</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Country</th>
                      <th className="px-4 py-3 font-semibold">Interests</th>
                      <th className="px-4 py-3 font-semibold">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{u.name}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                        <td className="px-4 py-3 font-mono">{u.countryCode}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.interests.join(', ')}</td>
                        <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white">
                  Upstream API Request Monitor
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto text-xs">
                  {overview.apiLogs.map((log) => (
                    <div key={log.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 dark:text-slate-200 truncate">{log.source}</div>
                        <div className="text-[11px] font-mono text-slate-400 truncate">
                          {log.errorMessage || log.endpoint}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <span className={log.ok ? 'text-emerald-500' : 'text-red-500'}>{log.status}</span> ·{' '}
                        <span className="text-slate-500 dark:text-slate-400">{log.latencyMs}ms</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white">
                  Administrator Audit Trail
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto text-xs">
                  {overview.adminLogs.map((log) => (
                    <div key={log.id} className="px-4 py-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 dark:text-white">{log.action}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 mt-0.5">{log.details}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
