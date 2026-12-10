import React, { useEffect, useState } from 'react';
import { AlertTriangle, CloudRain, CloudSun, Droplets, Gauge, LocateFixed, Search, Wind } from 'lucide-react';
import { WeatherForecastChart } from '../components/Charts';
import { useWatch24 } from '../context/Watch24Context';
import type { WeatherReport } from '../types/watch24';

export const WeatherPage: React.FC = () => {
  const { countries, homeCountryCode, selectedCountryCode, pushToast } = useWatch24();
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<
    Array<{ name: string; country: string; admin1?: string; lat: number; lng: number }>
  >([]);
  const [weather, setWeather] = useState<WeatherReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWeather = async (lat: number, lng: number, name: string, country: string) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(
        `/api/weather?lat=${lat}&lng=${lng}&name=${encodeURIComponent(name)}&country=${encodeURIComponent(country)}`
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Weather load failed');
      setWeather(data.weather);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch weather');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const targetCode =
      selectedCountryCode !== 'GLOBAL'
        ? selectedCountryCode
        : homeCountryCode !== 'GLOBAL'
        ? homeCountryCode
        : '';
    const match = countries.find((c) => c.code === targetCode) || countries[0];
    if (match) {
      loadWeather(match.lat, match.lng, match.capital || match.name, match.name);
    } else {
      loadWeather(46.2044, 6.1432, 'Geneva', 'Switzerland');
    }
  }, [homeCountryCode, selectedCountryCode, countries]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const resp = await fetch(`/api/weather/search?q=${encodeURIComponent(searchQuery.trim())}`);
    if (resp.ok) {
      const data = await resp.json();
      setSuggestions(data.results || []);
      if (data.results?.[0]) {
        const first = data.results[0];
        loadWeather(first.lat, first.lng, first.name, first.country);
      } else {
        pushToast('No matching city or country found in Open-Meteo geocoding', 'info');
      }
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      pushToast('Browser geolocation is unavailable', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadWeather(pos.coords.latitude, pos.coords.longitude, 'Your GPS Location', 'Detected Coordinates');
      },
      () => {
        pushToast('Location permission declined — search any city or country manually', 'info');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Global Weather Telemetry
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Live atmospheric observations and 7-day forecasts for any city worldwide via Open-Meteo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any city or country..."
                className="pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-56"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              Search
            </button>
          </form>

          <button
            type="button"
            onClick={handleUseMyGps}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5 text-blue-500" />
            My GPS Weather
          </button>
        </div>
      </div>

      {suggestions.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Matches:</span>
          {suggestions.map((s, idx) => (
            <button
              key={`${s.name}-${idx}`}
              type="button"
              onClick={() => loadWeather(s.lat, s.lng, s.name, s.country)}
              className="px-3 py-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:border-blue-500 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {s.name}, {s.admin1 ? `${s.admin1}, ` : ''}
              {s.country}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-xl text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && !weather ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-sm text-slate-500 dark:text-slate-400">
          Fetching live Open-Meteo meteorological forecast...
        </div>
      ) : weather ? (
        <>
          {weather.advisories.length > 0 && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Active Weather Advisories
              </div>
              {weather.advisories.map((adv, idx) => (
                <p key={idx} className="text-xs text-amber-800 dark:text-amber-200">
                  {adv}
                </p>
              ))}
            </div>
          )}

          {/* Current Conditions Hero Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">{weather.locationName}</h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {weather.country} · {weather.timezone} · {weather.lat.toFixed(2)}, {weather.lng.toFixed(2)}
                    </div>
                  </div>
                  <CloudSun className="w-8 h-8 text-blue-500" />
                </div>

                <div className="flex items-baseline gap-4 my-4">
                  <span className="text-5xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {weather.temperature}°C
                  </span>
                  <div>
                    <div className="text-base font-semibold text-slate-800 dark:text-slate-200">{weather.condition}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Feels like {weather.apparentTemperature}°C
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-blue-500" /> Humidity
                  </div>
                  <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {weather.humidity}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Wind className="w-3.5 h-3.5 text-blue-500" /> Wind
                  </div>
                  <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {weather.windSpeed} km/h
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <CloudRain className="w-3.5 h-3.5 text-blue-500" /> Rainfall
                  </div>
                  <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {weather.precipitation} mm
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-blue-500" /> Pressure
                  </div>
                  <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {Math.round(weather.surfacePressure)} hPa
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Next 16 Hours Temperature & Precipitation
                </h3>
                <span className="text-xs text-slate-400">{weather.source}</span>
              </div>
              <WeatherForecastChart hourly={weather.hourly} height={220} />
            </div>
          </div>

          {/* 7-Day Daily Forecast */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">7-Day Outlook</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Condition</th>
                    <th className="px-5 py-3 font-semibold text-right">High / Low</th>
                    <th className="px-5 py-3 font-semibold text-right">Precipitation</th>
                    <th className="px-5 py-3 font-semibold text-right">Max Wind</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {weather.daily.map((day) => (
                    <tr key={day.date} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                        {new Date(day.date).toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{day.condition}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {day.tempMax}°C / <span className="text-slate-500 dark:text-slate-400">{day.tempMin}°C</span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {day.precipitationSum} mm
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {day.windSpeedMax} km/h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
