import React, { useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, MapPin } from 'lucide-react';
import { DisasterDoughnutChart } from '../components/Charts';
import { useWatch24 } from '../context/Watch24Context';
import type { DisasterAlert, SeverityLevel } from '../types/watch24';

export const DisastersPage: React.FC = () => {
  const { disasters, isFallbackDisasters, focusOnMap } = useWatch24();
  const [typeFilter, setTypeFilter] = useState<'All' | DisasterAlert['type']>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');

  const filtered = useMemo(() => {
    return disasters.filter((d) => {
      if (typeFilter !== 'All' && d.type !== typeFilter) return false;
      if (severityFilter !== 'All' && d.severity !== severityFilter) return false;
      return true;
    });
  }, [disasters, typeFilter, severityFilter]);

  const countsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of disasters) {
      counts[d.type] = (counts[d.type] || 0) + 1;
    }
    return counts;
  }, [disasters]);

  const types: Array<'All' | DisasterAlert['type']> = [
    'All',
    'Earthquake',
    'Flood',
    'Cyclone',
    'Volcano',
    'Wildfire',
    'Tsunami',
    'Drought',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Natural Disasters Monitor
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Live seismic telemetry from USGS Earthquake Hazards and multi-hazard alerts from GDACS.
          </p>
        </div>

        <select
          aria-label="Filter disaster severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'All' | SeverityLevel)}
          className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
        >
          <option value="All">All Alert Levels</option>
          <option value="Major">Major (Red Alert)</option>
          <option value="Moderate">Moderate (Orange Alert)</option>
          <option value="Minor">Minor (Green Alert)</option>
        </select>
      </div>

      {isFallbackDisasters && (
        <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-900 dark:text-amber-200">
          Live USGS/GDACS feeds could not be reached from this sandbox; showing labelled reference disaster entries.
        </div>
      )}

      {/* Top Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Active Alerts</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {disasters.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Major (Red)</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-red-500 mt-1">
              {disasters.filter((d) => d.severity === 'Major').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Earthquakes (USGS)</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-500 mt-1">
              {disasters.filter((d) => d.agency === 'USGS').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">GDACS Alerts</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-blue-500 mt-1">
              {disasters.filter((d) => d.agency === 'GDACS').length}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Hazard Type Distribution</div>
          {Object.keys(countsByType).length > 0 ? (
            <DisasterDoughnutChart counts={countsByType} height={150} />
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400">No hazard data loaded yet.</div>
          )}
        </div>
      </div>

      {/* Type Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {types.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
              typeFilter === t
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Disaster Feed Cards */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No disasters match the selected filters.
            </div>
          ) : (
            filtered.map((d) => (
              <div
                key={d.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        d.severity === 'Major'
                          ? 'text-red-500'
                          : d.severity === 'Moderate'
                          ? 'text-amber-500'
                          : 'text-blue-500'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {d.severity} ({d.alertColor})
                    </span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">{d.type}</span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">Agency: {d.agency}</span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(d.publishedAt).toLocaleString()}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{d.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    {d.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1 font-mono tabular-nums">
                    <span>Location: {d.locationName}</span>
                    <span>Coords: {d.lat.toFixed(2)}, {d.lng.toFixed(2)}</span>
                    {typeof d.magnitude === 'number' && <span>Mag: M {d.magnitude}</span>}
                    {typeof d.depthKm === 'number' && <span>Depth: {d.depthKm} km</span>}
                    {d.tsunamiWarning && <span className="text-red-500 font-semibold">Tsunami Advisory Issued</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => focusOnMap(d.lat, d.lng, 6, true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Locate on Map
                  </button>
                  <a
                    href={d.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {d.agency}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
