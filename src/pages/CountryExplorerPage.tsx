import React, { useEffect, useMemo, useState } from 'react';
import { CloudSun, ExternalLink, LocateFixed, MapPin, Newspaper, Radio, Search } from 'lucide-react';
import { ArticleThumbnail } from '../components/ArticleThumbnail';
import { CountryEconomicChart } from '../components/Charts';
import { NearbyServicePanel } from '../components/NearbyServicePanel';
import { useWatch24 } from '../context/Watch24Context';
import type {
  CountryProfile,
  DisasterAlert,
  NewsArticle,
  NewsScope,
  PublisherRecord,
  WeatherReport,
} from '../types/watch24';

export const CountryExplorerPage: React.FC = () => {
  const {
    countries,
    selectedCountryCode,
    selectCountry,
    detectedLocation,
    detectGpsCountry,
    focusOnMap,
  } = useWatch24();

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [scopeTab, setScopeTab] = useState<'all' | NewsScope>('all');
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<{
    country: CountryProfile;
    headlines: NewsArticle[];
    disasters: DisasterAlert[];
    publishers: PublisherRecord[];
    weather: WeatherReport | null;
  } | null>(null);

  // If user enters Country Explorer from GLOBAL state, smoothly focus first alphabetical country
  const effectiveCountryCode = useMemo(() => {
    if (selectedCountryCode && selectedCountryCode !== 'GLOBAL') return selectedCountryCode;
    return countries[0]?.code || '';
  }, [selectedCountryCode, countries]);

  useEffect(() => {
    if (!effectiveCountryCode) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/countries/${encodeURIComponent(effectiveCountryCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.country) {
          setDetail({
            country: data.country,
            headlines: data.headlines || [],
            disasters: data.disasters || [],
            publishers: data.publishers || [],
            weather: data.weather || null,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveCountryCode]);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return countries.filter((c) => {
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.officialName.toLowerCase().includes(q) ||
        c.capital.toLowerCase().includes(q) ||
        c.continent.toLowerCase().includes(q) ||
        c.code.toLowerCase() === q ||
        c.nativeNames?.some((n) => n.toLowerCase().includes(q)) ||
        c.altSpellings?.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [countries, search, regionFilter]);

  const filteredHeadlines = useMemo(() => {
    const list = detail?.headlines || [];
    if (scopeTab === 'all') return list;
    return list.filter((h) => (h.scope || 'national') === scopeTab);
  }, [detail, scopeTab]);

  const c = detail?.country;
  const estBirthsYear =
    c && c.birthRatePer1000 ? Math.round(c.population * (c.birthRatePer1000 / 1000)) : null;
  const estDeathsYear =
    c && c.deathRatePer1000 ? Math.round(c.population * (c.deathRatePer1000 / 1000)) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Universal Country Explorer
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Select any country worldwide for national, regional, and local city news, configured publishers, weather, and verified indicators.
          </p>
        </div>

        <button
          type="button"
          onClick={() => detectGpsCountry()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Detect My Country via GPS
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Universal Directory */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search any country, native name, or capital..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {(['All', 'Asia', 'Europe', 'America', 'Africa', 'Oceania'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegionFilter(r)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      regionFilter === r
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                {filteredCountries.length}
              </span>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[640px] overflow-y-auto">
            {filteredCountries.map((item) => {
              const active = item.code === effectiveCountryCode;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setScopeTab('all');
                    selectCountry(item.code, false);
                  }}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl leading-none">{item.flag}</span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold truncate ${
                          active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.capital} · {item.continent}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {(item.population / 1e6).toFixed(1)}M
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Country Intelligence Profile */}
        <div className="lg:col-span-8 space-y-6">
          {loading && !c ? (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-sm text-slate-500 dark:text-slate-400">
              Loading country profile, World Bank indicators, local weather, and regional reporting...
            </div>
          ) : c ? (
            <>
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-4">
                    <div className="text-5xl leading-none">{c.flag}</div>
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{c.name}</h2>
                      <div className="text-sm text-slate-500 dark:text-slate-400">
                        {c.officialName} · {c.subregion}
                      </div>
                      {c.nativeNames && c.nativeNames.length > 0 && (
                        <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          Local names: {c.nativeNames.slice(0, 3).join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => focusOnMap(c.lat, c.lng, 5, true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-blue-500" />
                    Show on World Map
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed my-4">{c.summary}</p>

                {/* Geographic & Core Facts */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <div className="text-slate-400 dark:text-slate-500">Capital</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">{c.capital}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 dark:text-slate-500">Land Area</div>
                    <div className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {c.areaKm2.toLocaleString()} km²
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 dark:text-slate-500">Languages</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                      {c.languages.join(', ')}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 dark:text-slate-500">Currency</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">{c.currency}</div>
                  </div>
                </div>

                {/* Verified World Bank Metrics */}
                <div className="mt-5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                    Verified Indicators · {c.dataSource}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Population ({c.populationYear})
                      </div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {c.population.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
                      <div className="text-xs text-slate-500 dark:text-slate-400">GDP ({c.gdpYear})</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {c.gdpUsd ? `$${(c.gdpUsd / 1e9).toFixed(1)}B` : 'N/A'}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
                      <div className="text-xs text-slate-500 dark:text-slate-400">GDP per Capita</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {c.gdpPerCapitaUsd ? `$${c.gdpPerCapitaUsd.toLocaleString()}` : 'N/A'}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Life Expectancy</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {c.lifeExpectancy ? `${c.lifeExpectancy} yrs` : 'N/A'}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Birth Rate / 1,000</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {c.birthRatePer1000 ?? 'N/A'}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Death Rate / 1,000</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {c.deathRatePer1000 ?? 'N/A'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Transparent Demographic Estimates */}
                {estBirthsYear !== null && estDeathsYear !== null && (
                  <div className="mt-4 p-4 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 rounded-xl">
                    <div className="text-xs font-semibold text-blue-900 dark:text-blue-300 mb-2">
                      Mathematical Demographic Estimates (Derived from Official World Bank Rates)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Est. Births / Year</div>
                        <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          ~{estBirthsYear.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Est. Births / Day</div>
                        <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          ~{Math.round(estBirthsYear / 365.25).toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Est. Deaths / Year</div>
                        <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          ~{estDeathsYear.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Est. Deaths / Day</div>
                        <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          ~{Math.round(estDeathsYear / 365.25).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {c.historicalSeries && c.historicalSeries.some((s) => s.gdpUsd) && (
                  <div className="mt-5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Historical GDP Trend (USD Billions)
                    </div>
                    <CountryEconomicChart series={c.historicalSeries} />
                  </div>
                )}
              </div>

              {/* Nearby Service — Local Emergency Numbers */}
              <NearbyServicePanel
                variant="full"
                country={c}
                detectedLocation={detectedLocation}
                onDetectGps={detectGpsCountry}
              />

              {/* Capital Weather + Configured Publishers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Current Weather in {c.capital}
                    </h3>
                    <CloudSun className="w-5 h-5 text-blue-500" />
                  </div>
                  {detail?.weather ? (
                    <div className="space-y-3">
                      <div className="flex items-baseline gap-3">
                        <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          {detail.weather.temperature}°C
                        </span>
                        <span className="text-sm text-slate-600 dark:text-slate-300">{detail.weather.condition}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">Humidity</div>
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {detail.weather.humidity}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">Wind</div>
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {detail.weather.windSpeed} km/h
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">Rain</div>
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {detail.weather.precipitation} mm
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">Weather data temporarily unavailable.</p>
                  )}
                </div>

                {/* Configured Country Publishers Directory */}
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Country Source Coverage
                    </h3>
                    <Radio className="w-4 h-4 text-blue-500" />
                  </div>
                  {detail?.publishers && detail.publishers.length > 0 ? (
                    <div className="space-y-2.5">
                      {detail.publishers.map((pub) => (
                        <div
                          key={pub.id}
                          className="p-2.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{pub.name}</span>
                            <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                              {pub.reliabilityScore}/100
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {pub.scope} {pub.city ? `(${pub.city})` : ''} · {pub.languageName} · {pub.accessRestrictions}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Covered dynamically via multilingual GDELT DOC 2.0 index using native names and capital city queries.
                    </p>
                  )}
                </div>
              </div>

              {/* Country News Feed (National / Regional / Local City) */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Newspaper className="w-4 h-4 text-blue-500" />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {c.name} News & Local Reporting
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
                    {(
                      [
                        ['all', 'All'],
                        ['national', 'National'],
                        ['regional', 'Regional'],
                        ['local', 'Local City'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setScopeTab(id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                          scopeTab === id
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredHeadlines.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredHeadlines.slice(0, 12).map((h) => (
                      <a
                        key={h.id}
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex gap-3 p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-xl hover:border-blue-500/60 transition-colors"
                      >
                        <ArticleThumbnail
                          src={h.imageUrl}
                          alt={h.title}
                          category={h.category}
                          className="w-20 h-16 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mb-0.5 truncate">
                            {h.category} {h.city ? `· ${h.city}` : ''} · {h.language}
                          </div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {h.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between gap-2">
                            <span className="truncate">{h.publisher}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No articles matched this scope filter for {c.name}. Switch to "All" to view broader national and regional feeds.
                  </p>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
