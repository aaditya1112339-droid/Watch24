import React from 'react';
import { Check, LocateFixed, ShieldCheck } from 'lucide-react';
import { NearbyServicePanel } from '../components/NearbyServicePanel';
import { useWatch24 } from '../context/Watch24Context';
import type { NewsCategory } from '../types/watch24';

const ALL_CATEGORIES: NewsCategory[] = [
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

export const SettingsPage: React.FC = () => {
  const {
    homeCountryCode,
    homeAdminRegion,
    homeCity,
    locationDetectionEnabled,
    setLocationDetectionEnabled,
    setLocationPreference,
    geoHierarchies,
    countries,
    detectedLocation,
    detectGpsCountry,
    interests,
    toggleInterest,
    user,
    setAuthModalOpen,
    logout,
    pushToast,
  } = useWatch24();

  const selectedHomeCountry =
    countries.find((c) => c.code === homeCountryCode) ||
    (detectedLocation ? countries.find((c) => c.code === detectedLocation.countryCode) || null : null);

  const activeGeoHierarchy = geoHierarchies.find((g) => g.countryCode === homeCountryCode);
  const activeRegionNode = activeGeoHierarchy?.regions.find(
    (r) => r.name.toLowerCase() === homeAdminRegion.toLowerCase()
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          User Settings & Personalization
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Customize your country, province or state, city/municipality, optional GPS detection, and topic preferences across all {ALL_CATEGORIES.length} intelligence categories.
        </p>
      </div>

      {/* Account Card */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {user ? `${user.name} (${user.email})` : 'Guest Intelligence Session'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user
                ? 'Your saved news and location preferences sync to your account.'
                : 'Sign in or create an account to persist your saved news and location preferences across sessions.'}
            </p>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
          >
            Sign In / Register
          </button>
        )}
      </section>

      {/* Country, Province/State & City Location */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Location Hierarchy (Local → Province/State → Country → Worldwide)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose Worldwide for balanced global coverage, or select your country, province/state, and city. Raw GPS coordinates are never published publicly.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={locationDetectionEnabled}
              onChange={(e) => setLocationDetectionEnabled(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
            />
            Allow optional device location detection
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Country
            </label>
            <select
              aria-label="Select primary country"
              value={homeCountryCode}
              onChange={(e) => {
                setLocationPreference({ countryCode: e.target.value, adminRegion: '', city: '' });
                pushToast('Focus country preference updated', 'success');
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            >
              <option value="GLOBAL">🌐 All Countries (Worldwide Balanced)</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              {activeGeoHierarchy?.adminLevelLabel || 'State / Province / Region'}
            </label>
            {activeGeoHierarchy ? (
              <select
                aria-label="Select province or state"
                value={homeAdminRegion}
                onChange={(e) => {
                  setLocationPreference({
                    countryCode: homeCountryCode,
                    adminRegion: e.target.value,
                    city: '',
                  });
                  pushToast('Regional focus updated', 'success');
                }}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">All {activeGeoHierarchy.adminLevelLabel}s</option>
                {activeGeoHierarchy.regions.map((reg) => (
                  <option key={reg.id} value={reg.name}>
                    {reg.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={homeAdminRegion}
                onChange={(e) =>
                  setLocationPreference({
                    countryCode: homeCountryCode,
                    adminRegion: e.target.value,
                    city: homeCity,
                  })
                }
                placeholder="State or Province (optional)"
                disabled={homeCountryCode === 'GLOBAL'}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            )}
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              City / Municipality
            </label>
            {activeRegionNode && activeRegionNode.localities.length > 0 ? (
              <select
                aria-label="Select city or municipality"
                value={homeCity}
                onChange={(e) => {
                  setLocationPreference({
                    countryCode: homeCountryCode,
                    adminRegion: homeAdminRegion,
                    city: e.target.value,
                  });
                  pushToast('City preference updated', 'success');
                }}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="">All Cities in {activeRegionNode.name}</option>
                {activeRegionNode.localities.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={homeCity}
                onChange={(e) =>
                  setLocationPreference({
                    countryCode: homeCountryCode,
                    adminRegion: homeAdminRegion,
                    city: e.target.value,
                  })
                }
                placeholder="City / Locality (optional)"
                disabled={homeCountryCode === 'GLOBAL'}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {locationDetectionEnabled && (
            <button
              type="button"
              onClick={() => detectGpsCountry()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LocateFixed className="w-4 h-4 text-blue-500" />
              Detect Current City & Country (With Permission)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setLocationPreference({ countryCode: 'GLOBAL', adminRegion: '', city: '' });
              pushToast('Reset location preference to Worldwide', 'info');
            }}
            className="px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Reset to Worldwide
          </button>
        </div>

        <NearbyServicePanel
          variant="compact"
          country={selectedHomeCountry}
          detectedLocation={detectedLocation}
          onDetectGps={detectGpsCountry}
        />
      </section>

      {/* Personalized News Interests */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Preferred News Topics</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Selected topics boost matching headlines in personalized ranking across local, regional, national, and global reporting.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {ALL_CATEGORIES.map((cat) => {
            const active = interests.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleInterest(cat)}
                className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-[#0B1120] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate">{cat}</span>
                {active && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
