import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Globe,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minus,
  Newspaper,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { GlobalEvent, SeverityLevel } from '../types/watch24';
import { useWatch24 } from '../context/Watch24Context';
import { EarthGlobe3D, type EarthGlobe3DHandle } from './EarthGlobe3D';

interface WorldEventsMapProps {
  heightClass?: string;
  compact?: boolean;
  cockpitMode?: boolean;
  onInspectEvent?: (ev: GlobalEvent) => void;
}

const REGIONS = ['World', 'Asia', 'Europe', 'America', 'Africa', 'Oceania'] as const;
const TIME_WINDOWS = ['1h', '6h', '24h', '48h', '7d', 'All'] as const;
type TimeWindow = (typeof TIME_WINDOWS)[number];

const TIME_WINDOW_MS: Record<TimeWindow, number | null> = {
  '1h': 3600 * 1000,
  '6h': 6 * 3600 * 1000,
  '24h': 24 * 3600 * 1000,
  '48h': 48 * 3600 * 1000,
  '7d': 7 * 24 * 3600 * 1000,
  All: null,
};

const REGION_VIEWS: Record<(typeof REGIONS)[number], { center: [number, number]; zoom: number }> = {
  World: { center: [20, 12], zoom: 2 },
  Asia: { center: [28, 92], zoom: 3 },
  Europe: { center: [50, 12], zoom: 4 },
  America: { center: [12, -78], zoom: 3 },
  Africa: { center: [4, 20], zoom: 3 },
  Oceania: { center: [-24, 138], zoom: 4 },
};

const SEVERITY_COLORS: Record<SeverityLevel, { fill: string; halo: string }> = {
  Major: { fill: '#EF4444', halo: 'rgba(239, 68, 68, 0.25)' },
  Moderate: { fill: '#F59E0B', halo: 'rgba(245, 158, 11, 0.24)' },
  Minor: { fill: '#2563EB', halo: 'rgba(37, 99, 235, 0.22)' },
};

type LayerKey =
  | 'disasters'
  | 'politics'
  | 'regional'
  | 'economy'
  | 'tech'
  | 'civic'
  | 'borders'
  | 'publishers';

const LAYER_CONFIG: Array<{
  key: LayerKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { key: 'disasters', label: 'Natural Disasters', icon: Flame, accent: 'text-red-500' },
  { key: 'politics', label: 'Politics & Conflicts', icon: ShieldAlert, accent: 'text-amber-500' },
  { key: 'regional', label: 'National & Local News', icon: Newspaper, accent: 'text-blue-500' },
  { key: 'economy', label: 'Economy & Business', icon: Building2, accent: 'text-emerald-600' },
  { key: 'tech', label: 'Tech, Science & Climate', icon: Sparkles, accent: 'text-indigo-500' },
  { key: 'civic', label: 'Health, Sports & Society', icon: Activity, accent: 'text-teal-600' },
  { key: 'borders', label: 'Country Borders', icon: Globe, accent: 'text-slate-500' },
  { key: 'publishers', label: 'Publisher Hubs', icon: LocateFixed, accent: 'text-sky-600' },
];

const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const LIGHT_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

function mapEventToLayer(category: string): LayerKey {
  const c = category.toLowerCase();
  if (c.includes('disaster') || c.includes('earthquake') || c.includes('flood') || c.includes('cyclone') || c.includes('wildfire') || c.includes('volcano')) {
    return 'disasters';
  }
  if (c.includes('politic') || c.includes('international') || c.includes('conflict') || c.includes('protest')) {
    return 'politics';
  }
  if (c.includes('economy') || c.includes('business') || c.includes('trade')) {
    return 'economy';
  }
  if (c.includes('tech') || c.includes('science') || c.includes('environment') || c.includes('climate')) {
    return 'tech';
  }
  if (c.includes('health') || c.includes('education') || c.includes('sport') || c.includes('entertainment')) {
    return 'civic';
  }
  return 'regional';
}

export const WorldEventsMap: React.FC<WorldEventsMapProps> = ({
  heightClass = 'h-[460px]',
  compact = false,
  cockpitMode = false,
  onInspectEvent,
}) => {
  const {
    theme,
    events,
    selectedEvent,
    setSelectedEvent,
    selectCountry,
    focusCoordinates,
    countries,
    publishers,
    setActivePage,
  } = useWatch24();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const globeRef = useRef<EarthGlobe3DHandle | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const publishersLayerRef = useRef<L.LayerGroup | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);

  const [mapMode, setMapMode] = useState<'2d' | '3d'>(() => {
    try {
      return localStorage.getItem('watch24_map_mode') === '2d' ? '2d' : '3d';
    } catch {
      return '3d';
    }
  });

  const handleSetMapMode = (mode: '2d' | '3d') => {
    setMapMode(mode);
    try {
      localStorage.setItem('watch24_map_mode', mode);
    } catch {
      // Ignore storage errors
    }
  };
  const [region, setRegion] = useState<(typeof REGIONS)[number]>('World');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [locationQuery, setLocationQuery] = useState('');
  const [layersOpen, setLayersOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [utcNow, setUtcNow] = useState(() => new Date());
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    disasters: true,
    politics: true,
    regional: true,
    economy: true,
    tech: true,
    civic: true,
    borders: true,
    publishers: false,
  });

  useEffect(() => {
    if (!cockpitMode) return;
    const id = setInterval(() => setUtcNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [cockpitMode]);

  const toggleLayer = (key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredEvents = useMemo(() => {
    const now = Date.now();
    const maxAgeMs = TIME_WINDOW_MS[timeWindow];
    const q = locationQuery.trim().toLowerCase();

    return events.filter((ev) => {
      if (region !== 'World' && ev.region !== region) return false;
      if (severityFilter !== 'All' && ev.severity !== severityFilter) return false;
      const layerBucket = mapEventToLayer(ev.category);
      if (!layers[layerBucket]) return false;
      if (maxAgeMs !== null && now - new Date(ev.publishedAt).getTime() > maxAgeMs) return false;
      if (
        q &&
        !ev.countryName.toLowerCase().includes(q) &&
        !ev.locationName.toLowerCase().includes(q) &&
        !ev.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, region, severityFilter, layers, timeWindow, locationQuery]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20, 12],
      zoom: 2,
      minZoom: 2,
      maxZoom: 12,
      zoomControl: false,
      worldCopyJump: true,
    });

    const initialTile = L.tileLayer(theme === 'dark' ? DARK_TILES : LIGHT_TILES, {
      attribution: '&copy; OpenStreetMap &amp; CARTO',
      maxZoom: 18,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    const publishersLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileLayerRef.current = initialTile;
    markersLayerRef.current = markersLayer;
    publishersLayerRef.current = publishersLayer;

    // Fetch Natural Earth GeoJSON country boundaries
    fetch('/api/countries/geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((geojson) => {
        if (!geojson || !geojson.features || !mapRef.current) return;
        const layer = L.geoJSON(geojson, {
          style: {
            color: theme === 'dark' ? '#334155' : '#64748b',
            weight: 0.75,
            opacity: 0.6,
            fillColor: '#2563eb',
            fillOpacity: 0.04,
          },
          onEachFeature: (feature, featureLayer) => {
            const props = (feature.properties || {}) as Record<string, string>;
            const name = props.ADMIN || props.name || props.NAME || '';
            const iso = props.ISO_A2 || props['ISO3166-1-Alpha-2'] || '';
            featureLayer.on({
              mouseover: () => {
                (featureLayer as L.Path).setStyle({
                  weight: 1.5,
                  color: '#2563EB',
                  fillOpacity: 0.16,
                });
              },
              mouseout: () => {
                layer.resetStyle(featureLayer);
              },
              click: () => {
                if (iso && iso !== '-99') {
                  selectCountry(iso, false);
                } else if (name) {
                  selectCountry(name, false);
                }
              },
            });
            if (name) {
              featureLayer.bindTooltip(name, {
                sticky: true,
                direction: 'top',
                className: 'text-xs font-medium',
              });
            }
          },
        }).addTo(mapRef.current);
        geoLayerRef.current = layer;
      })
      .catch(() => {});

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      publishersLayerRef.current = null;
      geoLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectCountry]);

  // Swap tile layer & boundary color cleanly on theme change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(theme === 'dark' ? DARK_TILES : LIGHT_TILES, {
      attribution: '&copy; OpenStreetMap &amp; CARTO',
      maxZoom: 18,
    }).addTo(map);
    if (geoLayerRef.current) {
      geoLayerRef.current.setStyle({
        color: theme === 'dark' ? '#334155' : '#64748b',
        weight: 0.75,
        opacity: layers.borders ? 0.6 : 0,
        fillColor: '#2563eb',
        fillOpacity: layers.borders ? 0.04 : 0,
      });
    }
  }, [theme, layers.borders]);

  // Toggle GeoJSON border layer visibility
  useEffect(() => {
    const map = mapRef.current;
    const geo = geoLayerRef.current;
    if (!map || !geo) return;
    if (layers.borders) {
      if (!map.hasLayer(geo)) geo.addTo(map);
    } else if (map.hasLayer(geo)) {
      map.removeLayer(geo);
    }
  }, [layers.borders]);

  // Render event markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();

    for (const ev of filteredEvents) {
      if (!Number.isFinite(ev.lat) || !Number.isFinite(ev.lng)) continue;
      const palette = SEVERITY_COLORS[ev.severity];
      const isSelected = selectedEvent?.id === ev.id;
      const radius = ev.severity === 'Major' ? 10 : ev.severity === 'Moderate' ? 8 : 6;

      const markerHtml = `
        <div style="position:relative;width:${radius * 3}px;height:${radius * 3}px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:0;border-radius:9999px;background:${palette.halo};${isSelected ? 'border:2px solid #2563EB;' : ''}"></span>
          <span style="width:${radius * 1.35}px;height:${radius * 1.35}px;border-radius:9999px;background:${palette.fill};border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.32);"></span>
        </div>
      `;

      const icon = L.divIcon({
        html: markerHtml,
        className: 'watch24-marker-wrapper',
        iconSize: [radius * 3, radius * 3],
        iconAnchor: [radius * 1.5, radius * 1.5],
      });

      const marker = L.marker([ev.lat, ev.lng], { icon });

      // Build popup DOM safely
      const popupEl = document.createElement('div');
      popupEl.className = 'p-3.5 text-slate-900 dark:text-slate-100';

      const metaLine = document.createElement('div');
      metaLine.className = 'flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1';
      metaLine.textContent = `${ev.severity} · ${ev.category} · ${ev.agency}`;

      const titleEl = document.createElement('h4');
      titleEl.className = 'text-sm font-semibold text-slate-900 dark:text-white leading-snug mb-1.5';
      titleEl.textContent = ev.title;

      const coordsEl = document.createElement('div');
      coordsEl.className = 'text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-2';
      coordsEl.textContent = `${ev.locationName} (${ev.lat.toFixed(2)}, ${ev.lng.toFixed(2)})`;

      const actionsEl = document.createElement('div');
      actionsEl.className = 'flex items-center gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800';

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className =
        'px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer';
      inspectBtn.textContent = 'Inspect Event';
      inspectBtn.onclick = () => {
        setSelectedEvent(ev);
        if (ev.countryCode && ev.countryCode !== 'UN') {
          selectCountry(ev.countryCode, false);
        }
        onInspectEvent?.(ev);
      };

      const sourceLink = document.createElement('a');
      sourceLink.href = ev.sourceUrl;
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener noreferrer';
      sourceLink.className = 'px-2.5 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline';
      sourceLink.textContent = 'Source';

      actionsEl.appendChild(inspectBtn);
      actionsEl.appendChild(sourceLink);

      popupEl.appendChild(metaLine);
      popupEl.appendChild(titleEl);
      popupEl.appendChild(coordsEl);
      popupEl.appendChild(actionsEl);

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        setSelectedEvent(ev);
        if (ev.countryCode && ev.countryCode !== 'UN') {
          selectCountry(ev.countryCode, false);
        }
      });

      marker.addTo(layer);
    }
  }, [filteredEvents, selectedEvent, setSelectedEvent, selectCountry, onInspectEvent]);

  // Render optional Publisher Hub pins when layer enabled
  useEffect(() => {
    const layer = publishersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!layers.publishers) return;

    const countryLookup = new Map(countries.map((c) => [c.code.toUpperCase(), c]));
    const seenCountries = new Set<string>();
    for (const pub of publishers) {
      if (!pub.enabled || pub.countryCode === 'GLOBAL') continue;
      const code = pub.countryCode.toUpperCase();
      if (seenCountries.has(code)) continue;
      const country = countryLookup.get(code);
      if (!country) continue;
      seenCountries.add(code);

      const hubIcon = L.divIcon({
        html: `<div style="width:10px;height:10px;border-radius:3px;background:#0284C7;border:1.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
        className: 'watch24-marker-wrapper',
        iconSize: [10, 10],
        iconAnchor: [5, 5],
      });

      const marker = L.marker([country.lat, country.lng], { icon: hubIcon });
      marker.bindTooltip(`${country.flag} ${pub.name} (${pub.city || country.capital})`, {
        direction: 'top',
      });
      marker.on('click', () => selectCountry(country.code, false));
      marker.addTo(layer);
    }
  }, [layers.publishers, publishers, countries, selectCountry]);

  // Invalidate Leaflet container when toggling back from 3D to 2D
  useEffect(() => {
    if (mapMode === '2d' && mapRef.current) {
      const id = window.setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 60);
      return () => window.clearTimeout(id);
    }
  }, [mapMode]);

  // Respond to external focus requests
  useEffect(() => {
    if (!focusCoordinates) return;
    mapRef.current?.flyTo([focusCoordinates.lat, focusCoordinates.lng], focusCoordinates.zoom ?? 5, {
      duration: 0.7,
    });
    globeRef.current?.flyTo(focusCoordinates.lat, focusCoordinates.lng, 2.2);
  }, [focusCoordinates]);

  const handleRegionChange = (r: (typeof REGIONS)[number]) => {
    setRegion(r);
    const view = REGION_VIEWS[r];
    mapRef.current?.flyTo(view.center, view.zoom, { duration: 0.65 });
    globeRef.current?.flyTo(view.center[0], view.center[1], r === 'World' ? 2.85 : 2.35);
  };

  const handleLocationSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = locationQuery.trim().toLowerCase();
    if (!q) return;
    const countryMatch = countries.find(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.capital.toLowerCase().includes(q) ||
        c.nativeNames?.some((n) => n.toLowerCase().includes(q))
    );
    if (countryMatch) {
      selectCountry(countryMatch.code, false);
      mapRef.current?.flyTo([countryMatch.lat, countryMatch.lng], 5, { duration: 0.7 });
      globeRef.current?.flyTo(countryMatch.lat, countryMatch.lng, 2.15);
      return;
    }
    const eventMatch = events.find(
      (ev) => ev.locationName.toLowerCase().includes(q) || ev.countryName.toLowerCase().includes(q)
    );
    if (eventMatch) {
      setSelectedEvent(eventMatch);
      mapRef.current?.flyTo([eventMatch.lat, eventMatch.lng], 5, { duration: 0.7 });
      globeRef.current?.flyTo(eventMatch.lat, eventMatch.lng, 2.15);
    }
  };

  const utcDisplay = utcNow.toUTCString().replace('GMT', 'UTC');

  return (
    <div className="bg-white dark:bg-[#0D1117] border border-slate-200/90 dark:border-[#1E2633] rounded-xl shadow-xs overflow-hidden flex flex-col">
      {/* Clean Map Header Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-100 dark:border-[#1E2633] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0B0F15]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap font-display">
            {cockpitMode ? 'Global Situation Map' : 'World Events Map'}
          </span>

          <div className="hidden md:flex items-center gap-0.5 bg-slate-100 dark:bg-[#131923] p-0.5 rounded-lg">
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRegionChange(r)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  region === r
                    ? 'bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {cockpitMode && (
          <div className="hidden xl:block text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
            {utcDisplay}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <form onSubmit={handleLocationSearchSubmit} className="relative flex-1 min-w-[130px] sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="Jump to city or country..."
              aria-label="Filter map locations"
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-[#161C26] focus:border-blue-500 w-full sm:w-48 transition-colors"
            />
          </form>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | SeverityLevel)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="All">All Severities</option>
            <option value="Major">High Alert (Major)</option>
            <option value="Moderate">Elevated (Moderate)</option>
            <option value="Minor">Monitoring (Minor)</option>
          </select>

          {/* 2D Map / 3D Globe Switcher */}
          <div
            role="group"
            aria-label="Map projection mode"
            className="flex items-center bg-slate-100 dark:bg-[#131923] border border-slate-200 dark:border-[#242C3A] p-0.5 rounded-lg"
          >
            <button
              type="button"
              onClick={() => handleSetMapMode('2d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mapMode === '2d'
                  ? 'bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              2D Map
            </button>
            <button
              type="button"
              onClick={() => handleSetMapMode('3d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mapMode === '3d'
                  ? 'bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              3D Globe
            </button>
          </div>

          {compact && (
            <button
              type="button"
              onClick={() => setActivePage('world-map')}
              title="Open full-screen World Map"
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg cursor-pointer transition-colors"
              aria-label="Expand world map"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Mobile Region Tabs */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto w-full pt-0.5">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => handleRegionChange(r)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                region === r
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-[#131923] text-slate-600 dark:text-slate-300'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* 2D Leaflet Map / 3D WebGL Globe Canvas + Clean Floating Overlays */}
      <div className={`relative w-full ${heightClass}`}>
        <div
          ref={mapContainerRef}
          className={mapMode === '2d' ? 'w-full h-full z-0' : 'hidden'}
        />

        {mapMode === '3d' && (
          <div className="w-full h-full">
            <EarthGlobe3D
              ref={globeRef}
              events={filteredEvents}
              selectedEvent={selectedEvent}
              onSelectEvent={setSelectedEvent}
              onSelectCountry={(code) => selectCountry(code, false)}
              onInspectEvent={onInspectEvent}
              theme={theme}
              showBorders={layers.borders}
              showPublishers={layers.publishers}
              publishers={publishers}
              countries={countries}
            />
          </div>
        )}

        {/* Floating Left Time-Range + Layers Control Card */}
        <div
          className={`absolute top-3 left-3 z-[450] w-48 sm:w-56 max-w-[calc(100%-4.5rem)] bg-white/95 dark:bg-[#0D1117]/95 ${
            mapMode === '2d' ? 'backdrop-blur-md' : ''
          } border border-slate-200/90 dark:border-[#242C3A] rounded-xl shadow-md overflow-hidden`}
        >
          {/* Time Range Segmented Row */}
          <div className="grid grid-cols-6 border-b border-slate-100 dark:border-[#1E2633] bg-slate-50/90 dark:bg-[#0A0E14]">
            {TIME_WINDOWS.map((tw) => {
              const active = timeWindow === tw;
              return (
                <button
                  key={tw}
                  type="button"
                  onClick={() => setTimeWindow(tw)}
                  className={`py-1.5 text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C26]'
                  }`}
                >
                  {tw}
                </button>
              );
            })}
          </div>

          {/* Layers Header */}
          <button
            type="button"
            onClick={() => setLayersOpen((o) => !o)}
            className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141A24] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Layers
            </span>
            {layersOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
          </button>

          {layersOpen && (
            <div className="border-t border-slate-100 dark:border-[#1E2633] py-1.5 px-2 space-y-0.5 max-h-[270px] overflow-y-auto">
              {LAYER_CONFIG.map((item) => {
                const Icon = item.icon;
                const checked = layers[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleLayer(item.key)}
                    className="w-full flex items-center gap-2 px-1.5 py-1 rounded-md text-left hover:bg-slate-50 dark:hover:bg-[#161C26] transition-colors cursor-pointer"
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-transparent'
                      }`}
                    >
                      {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${item.accent}`} />
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Top-Right Custom Zoom Controls */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col bg-white/95 dark:bg-[#0D1117]/95 border border-slate-200 dark:border-[#242C3A] rounded-xl shadow-md overflow-hidden">
          <button
            type="button"
            onClick={() => {
              if (mapMode === '3d') globeRef.current?.zoomIn();
              else mapRef.current?.zoomIn();
            }}
            aria-label="Zoom in"
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#161C26] border-b border-slate-100 dark:border-[#1E2633] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (mapMode === '3d') globeRef.current?.zoomOut();
              else mapRef.current?.zoomOut();
            }}
            aria-label="Zoom out"
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#161C26] border-b border-slate-100 dark:border-[#1E2633] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRegion('World');
              if (mapMode === '3d') globeRef.current?.resetView();
              else mapRef.current?.flyTo(REGION_VIEWS.World.center, REGION_VIEWS.World.zoom, { duration: 0.65 });
            }}
            aria-label="Reset world view"
            title="Reset world view"
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#161C26] cursor-pointer"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom-Centered Clean Legend Strip */}
        <div
          className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-[400] max-w-[calc(100%-1rem)] overflow-x-auto bg-white/95 dark:bg-[#0D1117]/95 ${
            mapMode === '2d' ? 'backdrop-blur-md' : ''
          } border border-slate-200/90 dark:border-[#242C3A] rounded-lg px-2.5 sm:px-3.5 py-1.5 flex items-center gap-2 sm:gap-3.5 text-[11px] sm:text-xs text-slate-700 dark:text-slate-200 shadow-sm whitespace-nowrap`}
        >
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
            High Alert
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            Elevated
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
            Monitoring
          </span>
          {layers.publishers && (
            <span className="hidden md:flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
              Publisher Hub
            </span>
          )}
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {filteredEvents.length} markers
          </span>
        </div>
      </div>
    </div>
  );
};
