import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Filter,
  Globe,
  Play,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useWatch24 } from '../context/Watch24Context';
import type { PublisherCategory, PublisherLifecycleStatus, PublisherRecord } from '../types/watch24';

const CATEGORY_LABELS: Record<PublisherCategory, string> = {
  national_newspaper: 'National Newspaper',
  regional_newspaper: 'Regional Newspaper',
  local_newspaper: 'Local Newspaper',
  tv_news: 'TV News Channel',
  radio_newsroom: 'Radio Newsroom',
  digital_publisher: 'Digital Publisher',
  public_broadcaster: 'Public Broadcaster',
  business_financial: 'Business & Financial',
  independent_investigative: 'Independent Investigative',
  official_government: 'Official Government / Public Info',
};

const STATUS_STYLE: Record<PublisherLifecycleStatus, string> = {
  ACTIVE: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70',
  VERIFIED: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70',
  PENDING_REVIEW: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70',
  DISCOVERED: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/70',
  FAILED: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70',
  DISABLED: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-[#161C26] border-slate-200 dark:border-[#242C3A]',
};

export const SourcesMonitorPage: React.FC = () => {
  const {
    allPublishers,
    coverage,
    countries,
    geoHierarchies,
    user,
    token,
    refreshCoreData,
    pushToast,
  } = useWatch24();

  const isAdmin = user?.role === 'admin';

  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PublisherLifecycleStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | PublisherCategory>('ALL');
  const [languageFilter, setLanguageFilter] = useState('ALL');

  // Automated Discovery Tool State (Admin)
  const [discCountry, setDiscCountry] = useState('NP');
  const [discAdminRegion, setDiscAdminRegion] = useState('');
  const [discCity, setDiscCity] = useState('');
  const [discovering, setDiscovering] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<PublisherLifecycleStatus, number> = {
      ACTIVE: 0,
      VERIFIED: 0,
      PENDING_REVIEW: 0,
      DISCOVERED: 0,
      FAILED: 0,
      DISABLED: 0,
    };
    for (const p of allPublishers) {
      const st = p.status || (p.enabled ? 'ACTIVE' : 'DISABLED');
      counts[st] = (counts[st] || 0) + 1;
    }
    return counts;
  }, [allPublishers]);

  const publisherLanguages = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of allPublishers) {
      map.set(p.language.toLowerCase(), p.languageName);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [allPublishers]);

  const adminRegionsForCountry = useMemo(() => {
    if (countryFilter === 'ALL') return [];
    const h = geoHierarchies.find((g) => g.countryCode === countryFilter);
    if (h) return h.regions.map((r) => r.name);
    return Array.from(
      new Set(
        allPublishers
          .filter((p) => p.countryCode === countryFilter && p.adminRegion)
          .map((p) => p.adminRegion!)
      )
    );
  }, [countryFilter, geoHierarchies, allPublishers]);

  const filteredPublishers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPublishers.filter((p) => {
      const st = p.status || (p.enabled ? 'ACTIVE' : 'DISABLED');
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (countryFilter !== 'ALL' && p.countryCode !== countryFilter) return false;
      if (regionFilter !== 'ALL' && (p.adminRegion || '').toLowerCase() !== regionFilter.toLowerCase()) {
        return false;
      }
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (languageFilter !== 'ALL' && p.language.toLowerCase() !== languageFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.countryName} ${p.adminRegion || ''} ${p.city || ''} ${p.district || ''} ${p.languageName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allPublishers, query, countryFilter, regionFilter, statusFilter, categoryFilter, languageFilter]);

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isAdmin) return;
    setDiscovering(true);
    try {
      const resp = await fetch('/api/admin/sources/discover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          countryCode: discCountry,
          adminRegion: discAdminRegion || undefined,
          city: discCity || undefined,
          autoValidate: true,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Discovery failed');
      pushToast(
        `Discovered ${json.discoveredCount} candidates (${json.verifiedCount} verified, ${json.failedCount} pending/failed)`,
        'success'
      );
      await refreshCoreData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Discovery failed', 'error');
    } finally {
      setDiscovering(false);
    }
  };

  const handleValidateSweep = async () => {
    if (!token || !isAdmin) return;
    setSweeping(true);
    try {
      const resp = await fetch('/api/admin/sources/validate-sweep', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Validation sweep failed');
      pushToast(`Validated ${json.count} pending candidate sources`, 'success');
      await refreshCoreData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Sweep failed', 'error');
    } finally {
      setSweeping(false);
    }
  };

  const handleValidateSingle = async (pub: PublisherRecord) => {
    if (!token || !isAdmin) return;
    setTestingId(pub.id);
    try {
      const resp = await fetch(`/api/admin/sources/${encodeURIComponent(pub.id)}/validate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Feed validation failed');
      pushToast(
        `${pub.name}: ${json.result?.ok ? 'Feed verified' : 'Feed unreachable'}`,
        json.result?.ok ? 'success' : 'error'
      );
      await refreshCoreData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Validation failed', 'error');
    } finally {
      setTestingId(null);
    }
  };

  const handleChangeStatus = async (pub: PublisherRecord, nextStatus: PublisherLifecycleStatus) => {
    if (!token || !isAdmin) return;
    try {
      const resp = await fetch(`/api/admin/sources/${encodeURIComponent(pub.id)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Failed to update status');
      pushToast(`${pub.name} marked ${nextStatus}`, 'success');
      await refreshCoreData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const discHierarchy = geoHierarchies.find((g) => g.countryCode === discCountry);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight font-display">
            Global Sources &amp; Coverage Monitor
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Transparent tracking of active feeds, discovered publisher candidates, failed endpoints, Nepal 7-province readiness, and South Asia expansion.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refreshCoreData()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Coverage
        </button>
      </div>

      {/* Top Honest Coverage KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Active Publishers</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-1">
            {statusCounts.ACTIVE}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Healthy now: {coverage?.healthyPublishersCount ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Verified / Queued</div>
          <div className="text-2xl font-bold text-sky-600 dark:text-sky-400 font-mono tabular-nums mt-1">
            {statusCounts.VERIFIED}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Ready for activation</div>
        </div>
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Pending / Discovered</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums mt-1">
            {statusCounts.DISCOVERED + statusCounts.PENDING_REVIEW}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Awaiting validation</div>
        </div>
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Failed / Blocked</div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono tabular-nums mt-1">
            {statusCounts.FAILED}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Tracked honestly</div>
        </div>
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Countries Live</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
            {coverage?.countriesWithArticles ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Direct feeds: {coverage?.countriesWithPublishers ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Languages Active</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
            {coverage?.languagesAvailable?.length ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Multilingual index</div>
        </div>
      </div>

      {/* Nepal 7-Province & South Asia 8-Country Coverage Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Nepal 7 Provinces */}
        <section className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Nepal Pilot Coverage (All 7 Provinces)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Provincial publisher connectivity and live story yield
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-blue-600 dark:text-blue-400 font-semibold">
              Pilot #1
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2633] text-left text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 pr-2 font-medium">Province</th>
                  <th className="py-1.5 px-2 font-medium text-right">Active</th>
                  <th className="py-1.5 px-2 font-medium text-right">Healthy</th>
                  <th className="py-1.5 pl-2 font-medium text-right">Articles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#171E29]">
                {(coverage?.nepalProvinceCoverage || []).map((row) => (
                  <tr key={row.province} className="hover:bg-slate-50/70 dark:hover:bg-[#11161F]">
                    <td className="py-2 pr-2 font-medium text-slate-800 dark:text-slate-200">
                      {row.province}
                      {row.activeSources === 0 && (
                        <span className="ml-2 text-[10px] text-amber-600 dark:text-amber-400">
                          (GDELT fallback)
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.activeSources}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.healthySources}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {row.articleCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* South Asia 8 Countries */}
        <section className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                South Asia Regional Network (8 Nations)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Active vs. discovered vs. failed feed breakdown per country
              </p>
            </div>
            <Globe className="w-4 h-4 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2633] text-left text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 pr-2 font-medium">Country</th>
                  <th className="py-1.5 px-2 font-medium text-right">Active</th>
                  <th className="py-1.5 px-2 font-medium text-right">Discovered</th>
                  <th className="py-1.5 px-2 font-medium text-right">Failed</th>
                  <th className="py-1.5 pl-2 font-medium text-right">Articles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#171E29]">
                {(coverage?.southAsiaCoverage || []).map((row) => (
                  <tr
                    key={row.countryCode}
                    onClick={() => setCountryFilter(row.countryCode)}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#11161F] cursor-pointer"
                  >
                    <td className="py-2 pr-2 font-medium text-slate-800 dark:text-slate-200">
                      {row.countryName}{' '}
                      <span className="text-[10px] font-mono text-slate-400">({row.countryCode})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.activeSources}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      {row.discoveredSources}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {row.failedSources}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {row.articleCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Admin Source Discovery & Validation Controls */}
      {isAdmin && (
        <section className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Automated Publisher Discovery &amp; Feed Validation
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Discover real candidate newsrooms via GDELT &amp; regional directories, autodiscover RSS/Atom/sitemaps, and approve before activation.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleValidateSweep}
              disabled={sweeping}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-[#161C26] hover:bg-slate-200 dark:hover:bg-[#1E2633] text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {sweeping ? 'Validating...' : 'Validate Pending Candidates'}
            </button>
          </div>

          <form onSubmit={handleDiscover} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              aria-label="Target country for source discovery"
              value={discCountry}
              onChange={(e) => {
                setDiscCountry(e.target.value);
                setDiscAdminRegion('');
                setDiscCity('');
              }}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-800 dark:text-slate-200"
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} ({c.code})
                </option>
              ))}
            </select>

            {discHierarchy ? (
              <select
                aria-label="Target province or state for source discovery"
                value={discAdminRegion}
                onChange={(e) => setDiscAdminRegion(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-800 dark:text-slate-200"
              >
                <option value="">All {discHierarchy.adminLevelLabel}s</option>
                {discHierarchy.regions.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={discAdminRegion}
                onChange={(e) => setDiscAdminRegion(e.target.value)}
                placeholder="State / Province (optional)"
                className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-800 dark:text-slate-200"
              />
            )}

            <input
              type="text"
              value={discCity}
              onChange={(e) => setDiscCity(e.target.value)}
              placeholder="City / Locality (optional, e.g. Surkhet)"
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-800 dark:text-slate-200"
            />

            <button
              type="submit"
              disabled={discovering}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {discovering ? 'Discovering & Probing...' : 'Discover & Probe Sources'}
            </button>
          </form>
        </section>
      )}

      {/* Searchable Global Publisher Directory */}
      <section className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Searchable Global Publisher Directory
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ({filteredPublishers.length} shown of {allPublishers.length})
            </span>
          </div>
          {coverage?.limitationsNote && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-2xl">
              {coverage.limitationsNote}
            </p>
          )}
        </div>

        {/* Multi-Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search publisher, city, province, district..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            aria-label="Filter publishers by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setRegionFilter('ALL');
            }}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Countries</option>
            <option value="NP">Nepal (NP)</option>
            <option value="IN">India (IN)</option>
            <option value="BD">Bangladesh (BD)</option>
            <option value="PK">Pakistan (PK)</option>
            <option value="LK">Sri Lanka (LK)</option>
            <option value="BT">Bhutan (BT)</option>
            <option value="MV">Maldives (MV)</option>
            <option value="AF">Afghanistan (AF)</option>
            {countries
              .filter((c) => !['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF'].includes(c.code))
              .map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
          </select>

          <select
            aria-label="Filter publishers by province or state"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            disabled={adminRegionsForCountry.length === 0}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <option value="ALL">All Provinces / States</option>
            {adminRegionsForCountry.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter publishers by lifecycle status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PublisherLifecycleStatus)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE ({statusCounts.ACTIVE})</option>
            <option value="VERIFIED">VERIFIED ({statusCounts.VERIFIED})</option>
            <option value="PENDING_REVIEW">PENDING_REVIEW ({statusCounts.PENDING_REVIEW})</option>
            <option value="DISCOVERED">DISCOVERED ({statusCounts.DISCOVERED})</option>
            <option value="FAILED">FAILED ({statusCounts.FAILED})</option>
            <option value="DISABLED">DISABLED ({statusCounts.DISABLED})</option>
          </select>

          <select
            aria-label="Filter publishers by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | PublisherCategory)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Publisher Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Language Quick Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Language:</span>
          <select
            aria-label="Filter publishers by language"
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="px-2 py-1 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-md text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Languages ({publisherLanguages.length})</option>
            {publisherLanguages.map(([code, label]) => (
              <option key={code} value={code}>
                {label} ({code})
              </option>
            ))}
          </select>
        </div>

        {/* Directory Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2633] text-left text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-medium">Publisher</th>
                <th className="py-2 px-2 font-medium">Geography</th>
                <th className="py-2 px-2 font-medium">Category</th>
                <th className="py-2 px-2 font-medium">Language</th>
                <th className="py-2 px-2 font-medium">Status</th>
                <th className="py-2 px-2 font-medium text-right">Reliability</th>
                <th className="py-2 px-2 font-medium text-right">Articles</th>
                {isAdmin && <th className="py-2 pl-2 font-medium text-right">Admin Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#171E29]">
              {filteredPublishers.map((pub) => {
                const st: PublisherLifecycleStatus = pub.status || (pub.enabled ? 'ACTIVE' : 'DISABLED');
                return (
                  <tr key={pub.id} className="hover:bg-slate-50/70 dark:hover:bg-[#11161F] align-top">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{pub.name}</span>
                        <a
                          href={pub.websiteUrl || pub.feedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-blue-600"
                          title={pub.feedUrl}
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                        {pub.discoveryNotes || pub.accessRestrictions}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                      <div>
                        {pub.city ? `${pub.city}, ` : ''}
                        {pub.adminRegion ? `${pub.adminRegion} · ` : ''}
                        <span className="font-medium">{pub.countryName}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize">{pub.scope}</div>
                    </td>
                    <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                      {pub.category ? CATEGORY_LABELS[pub.category] : pub.scope}
                    </td>
                    <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                      {pub.languageName}{' '}
                      <span className="text-[10px] font-mono text-slate-400">({pub.language})</span>
                    </td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-semibold border rounded-md ${STATUS_STYLE[st]}`}
                      >
                        {st}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {pub.reliabilityScore}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900 dark:text-white font-semibold">
                      {pub.articleCount}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleValidateSingle(pub)}
                            disabled={testingId === pub.id}
                            title="Test HTTP & RSS/Atom feed connectivity"
                            className="px-2 py-1 text-[11px] border border-slate-200 dark:border-[#242C3A] rounded-md text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer disabled:opacity-50"
                          >
                            {testingId === pub.id ? 'Testing...' : 'Test'}
                          </button>
                          {st !== 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() => handleChangeStatus(pub, 'ACTIVE')}
                              title="Activate source into live ingestion"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-md cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Activate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleChangeStatus(pub, 'DISABLED')}
                              title="Disable source"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-slate-200 dark:border-[#242C3A] rounded-md text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                            >
                              <XCircle className="w-3 h-3" />
                              Disable
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {filteredPublishers.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No publishers match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
