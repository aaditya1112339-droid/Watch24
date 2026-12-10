import React, { useState } from 'react';
import {
  Ambulance,
  Check,
  Copy,
  ExternalLink,
  Flame,
  LocateFixed,
  PhoneCall,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { buildNearbyMapSearchUrl, getEmergencyNumbersForLocation } from '../lib/emergencyServices';
import type { CountryProfile, DetectedLocation } from '../types/watch24';

interface NearbyServicePanelProps {
  country: CountryProfile | null;
  detectedLocation: DetectedLocation | null;
  onDetectGps?: () => Promise<unknown>;
  variant?: 'compact' | 'full';
}

export const NearbyServicePanel: React.FC<NearbyServicePanelProps> = ({
  country,
  detectedLocation,
  onDetectGps,
  variant = 'full',
}) => {
  const [detecting, setDetecting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const matchingDetected =
    detectedLocation &&
    (!country || detectedLocation.countryCode.toUpperCase() === country.code.toUpperCase())
      ? detectedLocation
      : null;

  const info = getEmergencyNumbersForLocation(country, matchingDetected);

  const areaTitle = matchingDetected
    ? matchingDetected.localAreaLabel
    : country
    ? `${country.capital}, ${country.name}`
    : 'Select a country or detect GPS';

  const coordsLat = matchingDetected?.lat ?? country?.lat;
  const coordsLng = matchingDetected?.lng ?? country?.lng;

  const handleDetect = async () => {
    if (!onDetectGps || detecting) return;
    setDetecting(true);
    try {
      await onDetectGps();
    } finally {
      setDetecting(false);
    }
  };

  const handleCopy = (label: string, num: string) => {
    const clean = num.split('/')[0].trim();
    navigator.clipboard?.writeText(clean).then(() => {
      setCopiedKey(label);
      window.setTimeout(() => setCopiedKey(null), 1600);
    }).catch(() => {});
  };

  const toTelHref = (num: string) => `tel:${num.split('/')[0].replace(/[^0-9+*#]/g, '')}`;

  const primaryServices = [
    {
      key: 'police',
      label: 'Police',
      number: info.police,
      icon: Shield,
      colorClass: 'text-blue-600 dark:text-blue-400',
      bgClass: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200/80 dark:border-blue-900/70',
      mapType: 'police' as const,
    },
    {
      key: 'ambulance',
      label: 'Ambulance',
      number: info.ambulance,
      icon: Ambulance,
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-900/70',
      mapType: 'hospital' as const,
    },
    {
      key: 'fire',
      label: 'Fire Brigade',
      number: info.fire,
      icon: Flame,
      colorClass: 'text-red-600 dark:text-red-400',
      bgClass: 'bg-red-50 dark:bg-red-950/40 border-red-200/80 dark:border-red-900/70',
      mapType: 'fire station' as const,
    },
  ];

  if (!country && !matchingDetected) {
    return (
      <div className="p-3 bg-slate-50 dark:bg-[#11161F] border border-slate-200/80 dark:border-[#242C3A] rounded-lg space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
            <ShieldAlert className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>Nearby Service</span>
          </div>
          {onDetectGps && (
            <button
              type="button"
              onClick={handleDetect}
              disabled={detecting}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md cursor-pointer disabled:opacity-60"
            >
              <LocateFixed className="w-3 h-3" />
              {detecting ? 'Locating...' : 'Detect Local Area'}
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Choose a country or tap Detect Local Area to view local Police, Ambulance, and Fire Brigade numbers.
        </p>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="p-3 bg-slate-50 dark:bg-[#11161F] border border-slate-200/90 dark:border-[#242C3A] rounded-xl space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <ShieldAlert className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
              <span>Nearby Service</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {matchingDetected ? `Local area: ${areaTitle}` : `Emergency numbers · ${areaTitle}`}
            </div>
          </div>
          {onDetectGps && (
            <button
              type="button"
              onClick={handleDetect}
              disabled={detecting}
              title="Detect local area from GPS"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#242C3A] hover:border-blue-500 text-slate-700 dark:text-slate-200 rounded-md shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LocateFixed className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              {detecting ? 'GPS...' : matchingDetected ? 'Refresh GPS' : 'Use GPS'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {primaryServices.map((svc) => {
            const Icon = svc.icon;
            return (
              <a
                key={svc.key}
                href={toTelHref(svc.number)}
                className={`p-2 rounded-lg border ${svc.bgClass} hover:opacity-90 transition-opacity block`}
                title={`Call ${svc.label}: ${svc.number}`}
              >
                <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  <Icon className={`w-3 h-3 shrink-0 ${svc.colorClass}`} />
                  <span className="truncate">{svc.label}</span>
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 truncate">
                  {svc.number}
                </div>
              </a>
            );
          })}
        </div>

        {(info.universal || info.areaMatched) && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
            <span className="truncate">
              {info.areaMatched || `All-in-one SOS: ${info.universal}`}
            </span>
            {coordsLat !== undefined && coordsLng !== undefined && (
              <a
                href={buildNearbyMapSearchUrl('police', coordsLat, coordsLng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0"
              >
                Map
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Nearby Service</h3>
            {info.universal && (
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 rounded-md">
                SOS {info.universal}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {matchingDetected
              ? `Detected local area: ${areaTitle} (${matchingDetected.lat.toFixed(3)}, ${matchingDetected.lng.toFixed(3)})`
              : `Emergency dispatch numbers for ${areaTitle}`}
          </p>
        </div>

        {onDetectGps && (
          <button
            type="button"
            onClick={handleDetect}
            disabled={detecting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-blue-500 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-60"
          >
            <LocateFixed className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            {detecting ? 'Detecting Local Area...' : matchingDetected ? 'Refresh Local GPS' : 'Detect Local Area'}
          </button>
        )}
      </div>

      {/* Primary Emergency Services: Police, Ambulance, Fire Brigade */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {primaryServices.map((svc) => {
          const Icon = svc.icon;
          const copied = copiedKey === svc.key;
          return (
            <div key={svc.key} className={`p-3.5 rounded-xl border ${svc.bgClass} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <Icon className={`w-4 h-4 ${svc.colorClass}`} />
                  <span>{svc.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(svc.key, svc.number)}
                  aria-label={`Copy ${svc.label} number`}
                  className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {svc.number}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                <a
                  href={toTelHref(svc.number)}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <PhoneCall className="w-3 h-3" />
                  Call Now
                </a>
                {coordsLat !== undefined && coordsLng !== undefined && (
                  <a
                    href={buildNearbyMapSearchUrl(svc.mapType, coordsLat, coordsLng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline"
                  >
                    Nearest Station
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Additional Local Area Helplines */}
      {info.localHelplines && info.localHelplines.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {info.areaMatched || `${country?.name || 'Local'} Additional Helplines`}
          </div>
          <div className="flex flex-wrap gap-2">
            {info.localHelplines.map((item) => (
              <a
                key={`${item.label}-${item.number}`}
                href={toTelHref(item.number)}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-lg text-slate-700 dark:text-slate-200"
              >
                <span className="text-slate-500 dark:text-slate-400">{item.label}:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{item.number}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {info.localNotes && (
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{info.localNotes}</p>
      )}
    </section>
  );
};
