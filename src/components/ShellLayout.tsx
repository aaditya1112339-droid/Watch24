import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bookmark,
  Bot,
  ChevronDown,
  CloudSun,
  Compass,
  ExternalLink,
  Flame,
  Languages,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  Moon,
  Newspaper,
  Radar,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  UserCircle,
  X,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES, useWatch24 } from '../context/Watch24Context';
import type { Watch24Page } from '../types/watch24';
import { NearbyServicePanel } from './NearbyServicePanel';

interface NavGroup {
  label: string;
  items: Array<{ id: Watch24Page; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Global Intelligence',
    items: [
      { id: 'dashboard', label: 'Global Dashboard', icon: LayoutDashboard },
      { id: 'world-map', label: 'World Map', icon: MapIcon },
      { id: 'headlines', label: 'Headlines & Search', icon: Newspaper },
      { id: 'social', label: 'X & Social Pulse', icon: Radio },
    ],
  },
  {
    label: 'Countries & Telemetry',
    items: [
      { id: 'countries', label: 'Country Explorer', icon: Compass },
      { id: 'events', label: 'Event Explorer', icon: Activity },
      { id: 'disasters', label: 'Natural Disasters', icon: Flame },
      { id: 'weather', label: 'Weather', icon: CloudSun },
      { id: 'statistics', label: 'Global Statistics', icon: BarChart3 },
      { id: 'sources', label: 'Sources & Coverage', icon: Radar },
    ],
  },
  {
    label: 'Foresight & AI',
    items: [
      { id: 'future-outlook', label: 'Future Outlook', icon: Sparkles },
      { id: 'ai-assistant', label: 'AI Assistant', icon: Bot },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'saved', label: 'Saved News', icon: Bookmark },
      { id: 'settings', label: 'User Settings', icon: Settings },
      { id: 'admin', label: 'Admin Console', icon: Shield },
    ],
  },
];

const PRIMARY_TABS: Array<{ id: Watch24Page; label: string }> = [
  { id: 'dashboard', label: 'Overview' },
  { id: 'headlines', label: 'Headlines' },
  { id: 'social', label: 'Social' },
  { id: 'countries', label: 'Countries' },
  { id: 'sources', label: 'Sources' },
  { id: 'disasters', label: 'Disasters' },
  { id: 'ai-assistant', label: 'AI Brief' },
];

export const ShellLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    theme,
    toggleTheme,
    preferredLanguage,
    setPreferredLanguage,
    activePage,
    setActivePage,
    globalQuery,
    setGlobalQuery,
    homeCountryCode,
    homeAdminRegion,
    homeCity,
    locationDetectionEnabled,
    setLocationDetectionEnabled,
    setLocationPreference,
    geoHierarchies,
    selectedCountryCode,
    selectCountry,
    countries,
    detectedLocation,
    detectGpsCountry,
    refreshCoreData,
    loadingCore,
    user,
    logout,
    setAuthModalOpen,
    savedArticles,
    advertisements,
    toasts,
  } = useWatch24();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [localitySearch, setLocalitySearch] = useState('');

  const activeGeoHierarchy = geoHierarchies.find((g) => g.countryCode === homeCountryCode);
  const activeAdminRegionNode = activeGeoHierarchy?.regions.find(
    (r) => r.name.toLowerCase() === homeAdminRegion.toLowerCase()
  );

  const locationLabel = (() => {
    if (homeCity) return `${homeCity} · ${homeCountryCode}`;
    if (homeAdminRegion) return `${homeAdminRegion} · ${homeCountryCode}`;
    if (homeCountryCode !== 'GLOBAL') {
      const c = countries.find((x) => x.code === homeCountryCode);
      return c ? `${c.flag} ${c.name}` : homeCountryCode;
    }
    return 'Worldwide';
  })();

  const activeHeaderCountry =
    countries.find((c) => c.code === (selectedCountryCode !== 'GLOBAL' ? selectedCountryCode : homeCountryCode)) ||
    (detectedLocation ? countries.find((c) => c.code === detectedLocation.countryCode) || null : null);

  const sidebarAd =
    advertisements.find((a) => a.active && a.placement === 'sidebar') || advertisements.find((a) => a.active);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim().toLowerCase();
    if (!q) return;
    const countryMatch = countries.find(
      (c) =>
        c.name.toLowerCase() === q ||
        c.code.toLowerCase() === q ||
        c.nativeNames?.some((n) => n.toLowerCase() === q)
    );
    if (countryMatch) {
      selectCountry(countryMatch.code, true);
      return;
    }
    if (activePage !== 'headlines') {
      setActivePage('headlines');
    }
  };

  const handleNavClick = (page: Watch24Page) => {
    setActivePage(page);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080B10] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean White & Blue Top Navigation Bar */}
      <header className="sticky top-0 z-[950] h-14 bg-white/95 dark:bg-[#0B0F15]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[#1E2633] px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Zone 1: Menu Drawer + Watch24 Wordmark + Primary Tabs */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161C26] transition-colors cursor-pointer"
            aria-label="Open all Watch24 sections"
            title="All Watch24 Sections"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-[72px] h-7 rounded-md overflow-hidden border border-slate-200/80 dark:border-slate-700/70 bg-white flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/assets/aistudio/1796725548742_9eb61ed9.png"
                alt="Watch24"
                className="w-full h-full object-cover object-center scale-[1.28]"
              />
            </div>
            <span
              translate="no"
              className="text-base font-bold tracking-tight text-slate-900 dark:text-white font-display"
            >
              Watch24
            </span>
          </button>

          <nav className="hidden xl:flex items-center gap-1 ml-3" aria-label="Primary sections">
            {PRIMARY_TABS.map((tab) => {
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-[#161C26]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 2: Clean Search + Country Focus + Utility Controls */}
        <div className="flex items-center gap-2.5 flex-1 justify-end min-w-0">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xs hidden sm:block">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search country, city, or topic..."
              aria-label="Global multilingual search"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-[#161C26] focus:border-blue-500 transition-colors"
            />
          </form>

          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setLocationPickerOpen((prev) => !prev)}
                aria-expanded={locationPickerOpen}
                aria-label="Select focus country, province/state, and city"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 hover:border-blue-500 max-w-[195px] cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">{locationLabel}</span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </button>

              {locationPickerOpen && (
                <>
                  <div className="fixed inset-0 z-[940]" onClick={() => setLocationPickerOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 z-[960] bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#242C3A] rounded-xl shadow-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Location Intelligence Focus
                      </span>
                      <div className="flex items-center gap-2">
                        {locationDetectionEnabled && (
                          <button
                            type="button"
                            onClick={() => {
                              detectGpsCountry();
                              setLocationPickerOpen(false);
                            }}
                            className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            Use GPS
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setLocationPreference({ countryCode: 'GLOBAL', adminRegion: '', city: '' });
                            setLocationPickerOpen(false);
                          }}
                          className="text-[11px] text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
                        >
                          Worldwide
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          Quick Locality Search
                        </label>
                        <input
                          type="text"
                          value={localitySearch}
                          onChange={(e) => setLocalitySearch(e.target.value)}
                          placeholder="Type Kathmandu, Pokhara, Mumbai..."
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-800 dark:text-slate-200"
                        />
                        {localitySearch.trim().length >= 2 && (
                          <div className="mt-1 max-h-32 overflow-y-auto border border-slate-200 dark:border-[#242C3A] rounded-lg divide-y divide-slate-100 dark:divide-[#171E29]">
                            {geoHierarchies
                              .flatMap((gh) =>
                                gh.regions.flatMap((r) =>
                                  r.localities
                                    .filter((loc) =>
                                      `${loc.name} ${r.name} ${gh.countryName}`
                                        .toLowerCase()
                                        .includes(localitySearch.trim().toLowerCase())
                                    )
                                    .map((loc) => ({
                                      countryCode: gh.countryCode,
                                      countryName: gh.countryName,
                                      regionName: r.name,
                                      cityName: loc.name,
                                    }))
                                )
                              )
                              .slice(0, 6)
                              .map((hit) => (
                                <button
                                  key={`${hit.countryCode}-${hit.regionName}-${hit.cityName}`}
                                  type="button"
                                  onClick={() => {
                                    setLocationPreference({
                                      countryCode: hit.countryCode,
                                      adminRegion: hit.regionName,
                                      city: hit.cityName,
                                    });
                                    setLocalitySearch('');
                                    setLocationPickerOpen(false);
                                  }}
                                  className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-blue-50 dark:hover:bg-blue-950/30 text-slate-700 dark:text-slate-200 cursor-pointer"
                                >
                                  <span className="font-medium">{hit.cityName}</span>{' '}
                                  <span className="text-[11px] text-slate-400">
                                    · {hit.regionName}, {hit.countryName}
                                  </span>
                                </button>
                              ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          Country
                        </label>
                        <select
                          aria-label="Focus country selector"
                          value={homeCountryCode}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLocationPreference({ countryCode: val, adminRegion: '', city: '' });
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
                        >
                          <option value="GLOBAL">All Countries (Worldwide)</option>
                          {countries.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.flag} {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {activeGeoHierarchy && (
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            {activeGeoHierarchy.adminLevelLabel}
                          </label>
                          <select
                            aria-label="Province or state selector"
                            value={homeAdminRegion}
                            onChange={(e) =>
                              setLocationPreference({
                                countryCode: homeCountryCode,
                                adminRegion: e.target.value,
                                city: '',
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
                          >
                            <option value="">All {activeGeoHierarchy.adminLevelLabel}s</option>
                            {activeGeoHierarchy.regions.map((r) => (
                              <option key={r.id} value={r.name}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {activeAdminRegionNode && activeAdminRegionNode.localities.length > 0 && (
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            City / Municipality
                          </label>
                          <select
                            aria-label="City or municipality selector"
                            value={homeCity}
                            onChange={(e) =>
                              setLocationPreference({
                                countryCode: homeCountryCode,
                                adminRegion: homeAdminRegion,
                                city: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
                          >
                            <option value="">All cities in {activeAdminRegionNode.name}</option>
                            {activeAdminRegionNode.localities.map((loc) => (
                              <option key={loc.id} value={loc.name}>
                                {loc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-[#1E2633] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={locationDetectionEnabled}
                          onChange={(e) => setLocationDetectionEnabled(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                        <span>Allow device location detection</span>
                      </label>
                      {locationDetectionEnabled && (
                        <button
                          type="button"
                          onClick={() => {
                            detectGpsCountry();
                            setLocationPickerOpen(false);
                          }}
                          className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Detect GPS
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {locationDetectionEnabled && (
              <button
                type="button"
                onClick={() => detectGpsCountry()}
                title="Detect country & local area from browser GPS"
                aria-label="Detect country via GPS"
                className="p-2 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg transition-colors cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNearbyOpen((prev) => !prev)}
                title="Nearby Service — Police, Ambulance & Fire Brigade local emergency numbers"
                aria-expanded={nearbyOpen}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  nearbyOpen
                    ? 'bg-slate-100 dark:bg-[#161C26] border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#11161F] border-slate-200 dark:border-[#242C3A] text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="hidden xl:inline">Nearby Service</span>
              </button>

              {nearbyOpen && (
                <>
                  <div className="fixed inset-0 z-[940]" onClick={() => setNearbyOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 z-[960] bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#242C3A] rounded-xl shadow-xl p-2">
                    <NearbyServicePanel
                      variant="compact"
                      country={activeHeaderCountry}
                      detectedLocation={detectedLocation}
                      onDetectGps={detectGpsCountry}
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-1 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg px-2 py-1 shrink-0">
            <Languages className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <select
              aria-label="Preferred content and AI language"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang} className="bg-white dark:bg-[#11161F]">
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => refreshCoreData()}
            disabled={loadingCore}
            title="Refresh live global feeds"
            aria-label="Refresh live global feeds"
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCore ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label="Toggle color theme"
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActivePage(user.role === 'admin' ? 'admin' : 'settings')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg hover:border-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="max-w-[90px] truncate hidden sm:inline">{user.name}</span>
              </button>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-500 border border-slate-200 dark:border-[#242C3A] rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Slide-Out Full Navigation Drawer (All 13 Watch24 Modules) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[1200] flex">
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/65 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0B0F15] h-full border-r border-slate-200 dark:border-[#1E2633] z-10 flex flex-col shadow-xl">
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-[#1E2633] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-[76px] h-8 rounded-md overflow-hidden border border-slate-200/80 dark:border-slate-700/70 bg-white flex items-center justify-center shrink-0 shadow-xs">
                  <img
                    src="/assets/aistudio/1796725548742_9eb61ed9.png"
                    alt="Watch24"
                    className="w-full h-full object-cover object-center scale-[1.28]"
                  />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white tracking-tight font-display">
                    Watch24
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Global Intelligence</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Watch24 Full Navigation">
              {NAV_GROUPS.map((group) => {
                const visibleItems = group.items.filter(
                  (item) => item.id !== 'admin' || user?.role === 'admin'
                );
                if (visibleItems.length === 0) return null;
                return (
                  <div key={group.label}>
                    <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 tracking-wide">
                      {group.label}
                    </div>
                    <div className="space-y-0.5">
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        const active = activePage === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavClick(item.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C26]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 truncate">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  active ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.id === 'saved' && savedArticles.length > 0 && (
                              <span
                                className={`text-[11px] font-mono tabular-nums ${
                                  active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {savedArticles.length}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </nav>

            {sidebarAd && (
              <div className="p-3 border-t border-slate-200 dark:border-[#1E2633]">
                <div className="p-3 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-xl">
                  <div className="text-[11px] text-slate-400 dark:text-slate-500 mb-1">
                    Sponsored · {sidebarAd.sponsor}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1 leading-snug">
                    {sidebarAd.title}
                  </div>
                  {sidebarAd.description && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mb-2">
                      {sidebarAd.description}
                    </p>
                  )}
                  <a
                    href={sidebarAd.targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      fetch(`/api/ads/${encodeURIComponent(sidebarAd.id)}/click`, { method: 'POST' }).catch(() => {});
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Visit Partner
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Mobile Quick Search & Country Focus Strip (Desktop untouched) */}
      <div className="md:hidden bg-white/95 dark:bg-[#0B0F15]/95 border-b border-slate-200/80 dark:border-[#1E2633] px-3 py-2 flex items-center gap-2">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search news, city, country..."
            aria-label="Mobile global search"
            className="w-full pl-8 pr-2.5 py-2 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </form>
        <select
          aria-label="Mobile country selector"
          value={homeCountryCode}
          onChange={(e) => {
            const val = e.target.value;
            setLocationPreference({
              countryCode: val,
              adminRegion: '',
              city: '',
              navigateToExplorer: val !== 'GLOBAL',
            });
          }}
          className="px-2 py-2 text-xs font-medium bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500 max-w-[125px] shrink-0"
        >
          <option value="GLOBAL">Global</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => detectGpsCountry()}
          title="Detect country from GPS"
          aria-label="Mobile GPS detect country"
          className="p-2 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg cursor-pointer shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setNearbyOpen((prev) => !prev)}
          title="Nearby Service emergency numbers"
          aria-label="Nearby Service emergency numbers"
          className={`inline-flex items-center gap-1 px-2 py-2 text-[11px] font-medium border rounded-lg cursor-pointer shrink-0 transition-colors ${
            nearbyOpen
              ? 'bg-slate-100 dark:bg-[#161C26] border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#11161F] border-slate-200 dark:border-[#242C3A] hover:border-blue-500'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
          <span>Nearby Service</span>
        </button>
      </div>

      {nearbyOpen && (
        <div className="md:hidden px-3 py-2 bg-white dark:bg-[#0B0F15] border-b border-slate-200 dark:border-[#1E2633]">
          <NearbyServicePanel
            variant="compact"
            country={activeHeaderCountry}
            detectedLocation={detectedLocation}
            onDetectGps={detectGpsCountry}
          />
        </div>
      )}

      {/* Main Viewport: Clean padded canvas */}
      {activePage === 'dashboard' ? (
        <main className="flex-1 p-3 sm:p-4 pb-20 md:pb-4 max-w-[1680px] w-full mx-auto">{children}</main>
      ) : (
        <main className="flex-1 p-3.5 sm:p-6 pb-20 md:pb-6 max-w-[1600px] w-full mx-auto">{children}</main>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-[940] bg-white/95 dark:bg-[#0B0F15]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#1E2633] grid grid-cols-5 px-1 py-1"
      >
        {[
          { id: 'dashboard' as const, label: 'Overview', icon: LayoutDashboard },
          { id: 'headlines' as const, label: 'Headlines', icon: Newspaper },
          { id: 'countries' as const, label: 'Countries', icon: Compass },
          { id: 'world-map' as const, label: 'Map', icon: MapIcon },
          { id: 'ai-assistant' as const, label: 'AI Brief', icon: Bot },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavClick(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Inline Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-4 right-3 sm:right-4 z-[1300] space-y-2 max-w-[calc(100vw-1.5rem)] sm:max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2.5 rounded-xl border text-xs font-medium shadow-lg ${
                t.tone === 'error'
                  ? 'bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                  : t.tone === 'success'
                  ? 'bg-white dark:bg-[#0D1117] border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100'
                  : 'bg-white dark:bg-[#0D1117] border-slate-200 dark:border-[#242C3A] text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
