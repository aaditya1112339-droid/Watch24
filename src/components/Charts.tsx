import React from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { useWatch24 } from '../context/Watch24Context';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

export const CategoryBarChart: React.FC<{ counts: Record<string, number>; height?: number }> = ({
  counts,
  height = 200,
}) => {
  const { theme } = useWatch24();
  const isDark = theme === 'dark';
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const data = {
    labels: entries.map(([k]) => k),
    datasets: [
      {
        label: 'Articles',
        data: entries.map(([, v]) => v),
        backgroundColor: isDark ? '#3B82F6' : '#2563EB',
        borderRadius: 6,
        barThickness: 18,
      },
    ],
  };

  return (
    <div style={{ height }}>
      <Bar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 11 }, color: isDark ? '#94A3B8' : '#64748B' },
            },
            y: {
              beginAtZero: true,
              grid: { color: isDark ? '#1E293B' : '#F1F5F9' },
              ticks: { precision: 0, font: { size: 11 }, color: isDark ? '#94A3B8' : '#64748B' },
            },
          },
        }}
      />
    </div>
  );
};

export const DisasterDoughnutChart: React.FC<{ counts: Record<string, number>; height?: number }> = ({
  counts,
  height = 200,
}) => {
  const { theme } = useWatch24();
  const isDark = theme === 'dark';
  const entries = Object.entries(counts);
  const palette = ['#EF4444', '#F59E0B', '#3B82F6', '#0EA5E9', '#14B8A6', '#6366F1'];
  const data = {
    labels: entries.map(([k]) => k),
    datasets: [
      {
        data: entries.map(([, v]) => v),
        backgroundColor: entries.map((_, idx) => palette[idx % palette.length]),
        borderWidth: 2,
        borderColor: isDark ? '#111827' : '#FFFFFF',
      },
    ],
  };

  return (
    <div style={{ height }}>
      <Doughnut
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'right',
              labels: { boxWidth: 10, font: { size: 11 }, color: isDark ? '#CBD5E1' : '#334155' },
            },
          },
        }}
      />
    </div>
  );
};

export const DemographicsTrendChart: React.FC<{
  series: Array<{ year: string; population: number; gdpTrillions: number }>;
  height?: number;
}> = ({ series, height = 240 }) => {
  const { theme } = useWatch24();
  const isDark = theme === 'dark';
  const data = {
    labels: series.map((s) => s.year),
    datasets: [
      {
        label: 'World Population (Billions)',
        data: series.map((s) => Number((s.population / 1e9).toFixed(3))),
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.12)',
        fill: true,
        tension: 0.3,
        yAxisID: 'y',
      },
      {
        label: 'World GDP ($ Trillions)',
        data: series.map((s) => s.gdpTrillions),
        borderColor: isDark ? '#E2E8F0' : '#0F172A',
        backgroundColor: 'transparent',
        borderDash: [4, 4],
        tension: 0.3,
        yAxisID: 'y1',
      },
    ],
  };

  return (
    <div style={{ height }}>
      <Line
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 12, font: { size: 11 }, color: isDark ? '#CBD5E1' : '#334155' },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { size: 11 } },
            },
            y: {
              type: 'linear',
              position: 'left',
              grid: { color: isDark ? '#1E293B' : '#F1F5F9' },
              ticks: { color: '#3B82F6', font: { size: 11 } },
            },
            y1: {
              type: 'linear',
              position: 'right',
              grid: { drawOnChartArea: false },
              ticks: { color: isDark ? '#E2E8F0' : '#0F172A', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
};

export const CountryEconomicChart: React.FC<{
  series: Array<{ year: string; population?: number; gdpUsd?: number }>;
  height?: number;
}> = ({ series, height = 210 }) => {
  const { theme } = useWatch24();
  const isDark = theme === 'dark';
  const valid = series.filter((s) => s.gdpUsd);
  const data = {
    labels: valid.map((s) => s.year),
    datasets: [
      {
        label: 'GDP (USD Billions)',
        data: valid.map((s) => Number(((s.gdpUsd || 0) / 1e9).toFixed(2))),
        backgroundColor: '#3B82F6',
        borderRadius: 6,
        barThickness: 22,
      },
    ],
  };

  return (
    <div style={{ height }}>
      <Bar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { size: 11 } },
            },
            y: {
              grid: { color: isDark ? '#1E293B' : '#F1F5F9' },
              ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
};

export const WeatherForecastChart: React.FC<{
  hourly: Array<{ time: string; temperature: number; precipitationProbability: number }>;
  height?: number;
}> = ({ hourly, height = 220 }) => {
  const { theme } = useWatch24();
  const isDark = theme === 'dark';
  const slice = hourly.slice(0, 16);
  const data = {
    labels: slice.map((h) => new Date(h.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
    datasets: [
      {
        label: 'Temp (°C)',
        data: slice.map((h) => h.temperature),
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.14)',
        fill: true,
        tension: 0.35,
      },
      {
        label: 'Precip Prob (%)',
        data: slice.map((h) => h.precipitationProbability),
        borderColor: isDark ? '#94A3B8' : '#64748B',
        borderDash: [4, 4],
        tension: 0.3,
        yAxisID: 'y1',
      },
    ],
  };

  return (
    <div style={{ height }}>
      <Line
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 12, font: { size: 11 }, color: isDark ? '#CBD5E1' : '#334155' },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { size: 10 } },
            },
            y: {
              grid: { color: isDark ? '#1E293B' : '#F1F5F9' },
              ticks: { color: '#3B82F6', font: { size: 11 } },
            },
            y1: {
              position: 'right',
              min: 0,
              max: 100,
              grid: { drawOnChartArea: false },
              ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
};
