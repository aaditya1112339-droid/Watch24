import React, { useMemo, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { useWatch24 } from '../context/Watch24Context';
import type { SeverityLevel } from '../types/watch24';

export const EventExplorerPage: React.FC = () => {
  const { events, selectedEvent, setSelectedEvent, focusOnMap, selectCountry } = useWatch24();
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (severityFilter !== 'All' && e.severity !== severityFilter) return false;
      if (regionFilter !== 'All' && e.region !== regionFilter) return false;
      if (
        q &&
        !e.title.toLowerCase().includes(q) &&
        !e.countryName.toLowerCase().includes(q) &&
        !e.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, severityFilter, regionFilter, search]);

  const active =
    selectedEvent && filtered.some((e) => e.id === selectedEvent.id) ? selectedEvent : filtered[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Event Explorer</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Clustered major global developments ranked by recency, severity, source count, and geographic relevance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter events..."
            className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
          <select
            aria-label="Filter region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Regions</option>
            <option value="Asia">Asia</option>
            <option value="Europe">Europe</option>
            <option value="America">America</option>
            <option value="Africa">Africa</option>
            <option value="Oceania">Oceania</option>
          </select>
          <select
            aria-label="Filter severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | SeverityLevel)}
            className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Severities</option>
            <option value="Major">Major</option>
            <option value="Moderate">Moderate</option>
            <option value="Minor">Minor</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[680px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No events match these filters.
            </div>
          ) : (
            filtered.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEvent(ev)}
                className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${
                  active?.id === ev.id ? 'bg-blue-50/70 dark:bg-blue-950/40' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                  <span>
                    <strong
                      className={
                        ev.severity === 'Major'
                          ? 'text-red-500'
                          : ev.severity === 'Moderate'
                          ? 'text-amber-500'
                          : 'text-blue-500'
                      }
                    >
                      {ev.severity}
                    </strong>{' '}
                    · {ev.category} · {ev.city ? `${ev.city}, ` : ''}
                    {ev.adminRegion ? `${ev.adminRegion}, ` : ''}
                    {ev.countryName}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400 shrink-0">
                    {ev.status ? `${ev.status} · ` : ''}
                    {ev.corroborationCount ?? ev.sourceCount} src
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">{ev.title}</div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sticky top-20">
          {active ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  <strong
                    className={
                      active.severity === 'Major'
                        ? 'text-red-500'
                        : active.severity === 'Moderate'
                        ? 'text-amber-500'
                        : 'text-blue-500'
                    }
                  >
                    {active.severity}
                  </strong>{' '}
                  · {active.category} · Reported by {active.agency}
                </div>
                <span className="font-mono uppercase text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {active.status || 'active'} · {active.corroborationCount ?? active.sourceCount} sources
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-snug">{active.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{active.description}</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Location</div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {active.city ? `${active.city} · ` : ''}
                    {active.adminRegion ? `${active.adminRegion} · ` : ''}
                    {active.locationName}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Timeline</div>
                  <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-[11px]">
                    First:{' '}
                    {new Date(active.firstReportedAt || active.publishedAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    <br />
                    Latest:{' '}
                    {new Date(active.latestUpdateAt || active.updatedAt || active.publishedAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Reporting Signals</div>
                  <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-[11px]">
                    {active.reportingBreakdown
                      ? `${active.reportingBreakdown.original} orig · ${active.reportingBreakdown.syndicated} synd · ${active.reportingBreakdown.official} official`
                      : `${active.sourceCount} publisher reports`}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => focusOnMap(active.lat, active.lng, 6, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Locate on World Map
                </button>
                {active.countryCode !== 'UN' && (
                  <button
                    type="button"
                    onClick={() => selectCountry(active.countryCode, true)}
                    className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Inspect {active.countryName}
                  </button>
                )}
                <a
                  href={active.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline ml-auto"
                >
                  Primary Source
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {active.relatedArticles.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                    Associated Reports ({active.relatedArticles.length})
                  </h3>
                  <div className="space-y-2.5">
                    {active.relatedArticles.map((ra) => (
                      <a
                        key={ra.id}
                        href={ra.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg hover:border-blue-500/60 transition-colors"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {ra.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {ra.publisher} · {new Date(ra.publishedAt).toLocaleDateString()}
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Select an event from the list to inspect full details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
