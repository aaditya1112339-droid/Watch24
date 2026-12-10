import React, { useState } from 'react';
import { ExternalLink, ShieldAlert, Sparkles } from 'lucide-react';
import { useWatch24 } from '../context/Watch24Context';
import type { FutureOutlookAnalysis } from '../types/watch24';

const TOPICS = [
  'Artificial Intelligence & Compute',
  'Technology & Semiconductors',
  'Scientific Innovation',
  'Space Exploration',
  'Global Economy & Trade',
  'International Relations & Geopolitics',
  'Climate & Energy Transition',
];

export const FutureOutlookPage: React.FC = () => {
  const { preferredLanguage } = useWatch24();
  const [selectedTopic, setSelectedTopic] = useState(TOPICS[0]);
  const [analysis, setAnalysis] = useState<FutureOutlookAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (topic = selectedTopic) => {
    setSelectedTopic(topic);
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/future-outlook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, language: preferredLanguage }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Unable to generate Future Outlook analysis');
      setAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Future Outlook & Strategic Scenarios
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            AI scenario analysis grounded in Watch24’s collected reporting, clearly separating verified facts from uncertain projections.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleGenerate(selectedTopic)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? 'Analyzing Current Reporting...' : 'Generate Scenario Briefing'}
        </button>
      </div>

      {/* Topic Selector */}
      <div className="flex flex-wrap gap-2">
        {TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleGenerate(t)}
            disabled={loading}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              selectedTopic === t
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-xl text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {!analysis && !loading && !error && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Select a domain to generate a grounded scenario briefing
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
            Every Future Outlook briefing inspects current GDELT, RSS, Guardian, and disaster feeds to establish a factual baseline before outlining possible future trajectories.
          </p>
          <button
            type="button"
            onClick={() => handleGenerate(selectedTopic)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Analyze {selectedTopic}
          </button>
        </div>
      )}

      {loading && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-sm text-slate-500 dark:text-slate-400">
          Synthesizing live Watch24 intelligence feeds for "{selectedTopic}"...
        </div>
      )}

      {analysis && !loading && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Topic: {analysis.topic} · Analysis Date:{' '}
                  <span className="font-mono">{new Date(analysis.analysisDate).toLocaleString()}</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{analysis.title}</h2>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-400">Analytical Confidence</div>
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {analysis.confidenceLevel}
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Fact vs. Speculation Notice: </span>
                {analysis.factVsSpeculationNote}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              <div className="lg:col-span-5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  Verified Factual Basis (Current Reporting)
                </h3>
                <ul className="space-y-2">
                  {analysis.verifiedFactBasis.map((fact, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-lg"
                    >
                      {fact}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Possible Future Scenarios (Non-Confirmed Projections)
                </h3>
                {analysis.possibleScenarios.map((sc, idx) => (
                  <div
                    key={idx}
                    className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1120] rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{sc.scenarioTitle}</h4>
                      <span className="text-xs font-mono text-blue-600 dark:text-blue-400 shrink-0">{sc.horizon}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{sc.description}</p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                      Key Drivers: {sc.drivers.join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {analysis.sources.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Supporting Source Evidence
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {analysis.sources.map((src, idx) => (
                    <a
                      key={idx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:border-blue-500 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{src.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{src.publisher}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
