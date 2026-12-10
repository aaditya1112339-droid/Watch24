import { store } from '../store.js';
import type { WeatherReport } from '../../src/types/watch24.js';

const weatherCache = new Map<string, { data: WeatherReport; fetchedAt: number }>();

export function describeWmoCode(code: number): string {
  const table: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow fall',
    73: 'Moderate snow fall',
    75: 'Heavy snow fall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return table[code] || 'Variable conditions';
}

export async function searchWeatherLocations(query: string): Promise<
  Array<{ name: string; country: string; admin1?: string; lat: number; lng: number }>
> {
  const q = query.trim();
  if (!q) return [];
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`Open-Meteo geocoding HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      results?: Array<{ name: string; country?: string; admin1?: string; latitude: number; longitude: number }>;
    };
    store.recordApiLog({
      source: 'Open-Meteo Geocoding',
      endpoint: 'geocoding-api.open-meteo.com/v1/search',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
    return (data.results || []).map((r) => ({
      name: r.name,
      country: r.country || 'Unknown',
      admin1: r.admin1,
      lat: r.latitude,
      lng: r.longitude,
    }));
  } catch (err) {
    clearTimeout(timer);
    store.recordApiLog({
      source: 'Open-Meteo Geocoding',
      endpoint: 'geocoding-api.open-meteo.com/v1/search',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Geocoding failed',
    });
    return [];
  }
}

export async function getWeatherByCoords(
  lat: number,
  lng: number,
  locationName = 'Selected Location',
  country = ''
): Promise<WeatherReport> {
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < 1000 * 60 * 10) {
    return { ...cached.data, locationName: locationName || cached.data.locationName, country: country || cached.data.country };
  }

  const start = Date.now();
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure` +
    `&hourly=temperature_2m,precipitation_probability,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
    `&timezone=auto&forecast_days=7`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`Open-Meteo HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      timezone: string;
      current: {
        time: string;
        temperature_2m: number;
        relative_humidity_2m: number;
        apparent_temperature: number;
        precipitation: number;
        weather_code: number;
        wind_speed_10m: number;
        wind_direction_10m: number;
        surface_pressure: number;
      };
      hourly: {
        time: string[];
        temperature_2m: number[];
        precipitation_probability: number[];
        weather_code: number[];
      };
      daily: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_sum: number[];
        wind_speed_10m_max: number[];
      };
    };

    const advisories: string[] = [];
    if (json.current.wind_speed_10m >= 50) advisories.push(`High wind alert: ${json.current.wind_speed_10m} km/h sustained winds.`);
    if (json.current.temperature_2m >= 38) advisories.push(`Extreme heat advisory: ${json.current.temperature_2m}°C recorded.`);
    if (json.current.temperature_2m <= -10) advisories.push(`Severe cold advisory: ${json.current.temperature_2m}°C recorded.`);
    if (json.current.weather_code >= 95) advisories.push('Thunderstorm activity detected in current observation.');
    if ((json.daily.precipitation_sum?.[0] ?? 0) >= 35) advisories.push('Heavy daily rainfall expected — localized flood vigilance advised.');

    const report: WeatherReport = {
      locationName,
      country,
      lat,
      lng,
      timezone: json.timezone || 'UTC',
      observedAt: json.current.time,
      temperature: json.current.temperature_2m,
      apparentTemperature: json.current.apparent_temperature,
      humidity: json.current.relative_humidity_2m,
      windSpeed: json.current.wind_speed_10m,
      windDirection: json.current.wind_direction_10m,
      precipitation: json.current.precipitation,
      surfacePressure: json.current.surface_pressure,
      weatherCode: json.current.weather_code,
      condition: describeWmoCode(json.current.weather_code),
      advisories,
      daily: (json.daily?.time || []).map((date, i) => ({
        date,
        weatherCode: json.daily.weather_code[i] ?? 0,
        condition: describeWmoCode(json.daily.weather_code[i] ?? 0),
        tempMax: json.daily.temperature_2m_max[i] ?? 0,
        tempMin: json.daily.temperature_2m_min[i] ?? 0,
        precipitationSum: json.daily.precipitation_sum[i] ?? 0,
        windSpeedMax: json.daily.wind_speed_10m_max[i] ?? 0,
      })),
      hourly: (json.hourly?.time || []).slice(0, 24).map((time, i) => ({
        time,
        temperature: json.hourly.temperature_2m[i] ?? 0,
        precipitationProbability: json.hourly.precipitation_probability[i] ?? 0,
        weatherCode: json.hourly.weather_code[i] ?? 0,
      })),
      source: 'Open-Meteo Live Weather API',
    };

    weatherCache.set(cacheKey, { data: report, fetchedAt: Date.now() });
    store.recordApiLog({
      source: 'Open-Meteo Forecast',
      endpoint: 'api.open-meteo.com/v1/forecast',
      status: 200,
      ok: true,
      latencyMs: Date.now() - start,
    });
    return report;
  } catch (err) {
    clearTimeout(timer);
    store.recordApiLog({
      source: 'Open-Meteo Forecast',
      endpoint: 'api.open-meteo.com/v1/forecast',
      status: 503,
      ok: false,
      latencyMs: Date.now() - start,
      errorMessage: err instanceof Error ? err.message : 'Weather fetch failed',
    });
    throw err;
  }
}
