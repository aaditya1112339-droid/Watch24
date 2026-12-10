import React, { useEffect, useState } from 'react';
import { CategoryBarChart, DemographicsTrendChart, DisasterDoughnutChart } from '../components/Charts';
import type { WorldDemographics } from '../types/watch24';

interface StatsPayload {
  demographics: WorldDemographics;
  platformMetrics: {
    countriesWithEvents: number;
    totalCollectedArticles: number;
    majorActiveEvents: number;
    totalActiveEvents: number;
    earthquakeCount24h: number;
    weatherAndDisasterAlerts: number;
    categoryBreakdown: Record<string, number>;
    disasterBreakdown: Record<string, number>;
    lastUpdatedAt: string;
  };
}

export const StatisticsPage: React.FC = () => {
  const [data, setData] = useState<StatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    fetch('/api/statistics')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (loading && !data) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-sm text-slate-500 dark:text-slate-400">
        Loading World Bank Open Data and Watch24 telemetry...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-sm text-red-500">
        Unable to load global statistics right now.
      </div>
    );
  }

  const { demographics, platformMetrics } = data;
  const nowUtc = new Date();
  const secondsSinceMidnightUtc =
    nowUtc.getUTCHours() * 3600 + nowUtc.getUTCMinutes() * 60 + nowUtc.getUTCSeconds();

  const estimatedBirthsToday = Math.round(
    (secondsSinceMidnightUtc + (elapsedSeconds % 2)) * demographics.estimatedBirthsPerSecond
  );
  const estimatedDeathsToday = Math.round(
    (secondsSinceMidnightUtc + (elapsedSeconds % 2)) * demographics.estimatedDeathsPerSecond
  );
  const estimatedNetToday = estimatedBirthsToday - estimatedDeathsToday;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Global Statistics & World Demographics
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Official World Bank annual benchmarks clearly separated from mathematical daily/live demographic estimates.
        </p>
      </div>

      {/* Platform Intelligence Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Countries with Reported Events</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-500 mt-1">
            {platformMetrics.countriesWithEvents}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Active mapped coverage</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Collected News Articles</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {platformMetrics.totalCollectedArticles}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Deduplicated across feeds</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Major Active Events</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-500 mt-1">
            {platformMetrics.majorActiveEvents}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Out of {platformMetrics.totalActiveEvents} tracked</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Earthquakes (24h USGS)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-500 mt-1">
            {platformMetrics.earthquakeCount24h}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {platformMetrics.weatherAndDisasterAlerts} total hazard alerts
          </div>
        </div>
      </div>

      {/* Verified World Bank Data vs Mathematical Estimates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Verified Official Indicators */}
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Verified World Bank Indicators
            </h2>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Official Dataset ({demographics.populationYear})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-500 dark:text-slate-400">World Population</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {demographics.worldPopulation.toLocaleString()}
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                World Nominal GDP ({demographics.gdpYear})
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                ${(demographics.worldGdpUsd / 1e12).toFixed(2)}T
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-500 dark:text-slate-400">Crude Birth Rate</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {demographics.birthRatePer1000} / 1,000
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-500 dark:text-slate-400">Crude Death Rate</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {demographics.deathRatePer1000} / 1,000
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-500 dark:text-slate-400">Global Life Expectancy</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {demographics.lifeExpectancy} years
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-500 dark:text-slate-400">Annual Population Growth</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {demographics.populationGrowthPct}%
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">
            Source: {demographics.dataSource}.
          </p>
        </section>

        {/* Estimated Counters (Explicitly Labelled) */}
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Estimated Global Births & Deaths
            </h2>
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Mathematical Estimate</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/35 border border-blue-100 dark:border-blue-900/60 rounded-lg">
              <div className="text-xs text-slate-600 dark:text-slate-300">Est. Births Today (UTC)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
                ~{estimatedBirthsToday.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                ~{demographics.estimatedBirthsPerSecond}/sec
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg">
              <div className="text-xs text-slate-600 dark:text-slate-300">Est. Deaths Today (UTC)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                ~{estimatedDeathsToday.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                ~{demographics.estimatedDeathsPerSecond}/sec
              </div>
            </div>
            <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-100 dark:border-emerald-900/60 rounded-lg">
              <div className="text-xs text-slate-600 dark:text-slate-300">Est. Net Growth Today</div>
              <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                +~{estimatedNetToday.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">Projected model</div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0B1120] text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Period</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Est. Births</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Est. Deaths</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                <tr>
                  <td className="px-3.5 py-2.5 font-sans text-slate-700 dark:text-slate-300">Per Day (Average)</td>
                  <td className="px-3.5 py-2.5 text-right text-slate-900 dark:text-white">
                    ~{demographics.estimatedBirthsPerDay.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-slate-900 dark:text-white">
                    ~{demographics.estimatedDeathsPerDay.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 font-sans text-slate-700 dark:text-slate-300">Per Month (Average)</td>
                  <td className="px-3.5 py-2.5 text-right text-slate-900 dark:text-white">
                    ~{demographics.estimatedBirthsPerMonth.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-slate-900 dark:text-white">
                    ~{demographics.estimatedDeathsPerMonth.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 font-sans text-slate-700 dark:text-slate-300">Per Year (Annualized)</td>
                  <td className="px-3.5 py-2.5 text-right text-slate-900 dark:text-white">
                    ~{demographics.estimatedBirthsPerYear.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-slate-900 dark:text-white">
                    ~{demographics.estimatedDeathsPerYear.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/60 rounded-lg p-2.5 mt-3 leading-relaxed">
            {demographics.methodologyNote}
          </p>
        </section>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
            World Population & GDP Historical Trajectory
          </h3>
          <DemographicsTrendChart series={demographics.historicalSeries} height={240} />
        </div>
        <div className="lg:col-span-3 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">News Categories Collected</h3>
          <CategoryBarChart counts={platformMetrics.categoryBreakdown} height={240} />
        </div>
        <div className="lg:col-span-3 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">Disaster Alert Mix</h3>
          <DisasterDoughnutChart counts={platformMetrics.disasterBreakdown} height={240} />
        </div>
      </div>
    </div>
  );
};
