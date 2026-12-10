import React from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { WorldEventsMap } from '../components/WorldEventsMap';
import { useWatch24 } from '../context/Watch24Context';

export const WorldMapPage: React.FC = () => {
  const { events, selectedEvent, setSelectedEvent, focusOnMap, selectCountry } = useWatch24();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Interactive World Map</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Explore global event hotspots, seismic activity, flood alerts, and country boundaries.
          </p>
        </div>
      </div>

      <WorldEventsMap heightClass="h-[540px]" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">Selected Marker Inspector</h2>
          {selectedEvent ? (
            <div className="space-y-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedEvent.severity}</span> ·{' '}
                {selectedEvent.category} · {selectedEvent.agency}
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {selectedEvent.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{selectedEvent.description}</p>
              <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Country / Location</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">{selectedEvent.locationName}</div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Coordinates</div>
                  <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedEvent.lat.toFixed(3)}, {selectedEvent.lng.toFixed(3)}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {selectedEvent.countryCode !== 'UN' && (
                  <button
                    type="button"
                    onClick={() => selectCountry(selectedEvent.countryCode, true)}
                    className="px-3.5 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    Open Country Profile
                  </button>
                )}
                <a
                  href={selectedEvent.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Original Source
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select a marker on the map or from the active event list.
            </p>
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Active Mapped Events</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {events.length} events
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
            {events.slice(0, 15).map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  setSelectedEvent(ev);
                  focusOnMap(ev.lat, ev.lng, 5, false);
                }}
                className={`w-full text-left px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                  selectedEvent?.id === ev.id ? 'bg-blue-50/60 dark:bg-blue-950/40' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                    <span
                      className={
                        ev.severity === 'Major'
                          ? 'text-red-500 font-semibold'
                          : ev.severity === 'Moderate'
                          ? 'text-amber-500 font-semibold'
                          : 'text-blue-500 font-semibold'
                      }
                    >
                      {ev.severity}
                    </span>{' '}
                    · {ev.category} · {ev.countryName}
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{ev.title}</div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-400 shrink-0 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-500" />
                  {ev.lat.toFixed(1)}, {ev.lng.toFixed(1)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
