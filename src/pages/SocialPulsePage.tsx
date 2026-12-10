import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Heart,
  MessageCircle,
  RefreshCw,
  Repeat2,
  Search,
  Share2,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useWatch24 } from '../context/Watch24Context';
import type { SocialPlatform, SocialPost } from '../types/watch24';

const PLATFORM_TABS: Array<{ id: 'ALL' | SocialPlatform; label: string }> = [
  { id: 'ALL', label: 'All Platforms' },
  { id: 'x', label: 'X (Twitter)' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'bluesky', label: 'Bluesky' },
  { id: 'mastodon', label: 'Mastodon' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'reddit', label: 'Reddit' },
];

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export const PlatformBadgeIcon: React.FC<{ platform: SocialPlatform; className?: string }> = ({
  platform,
  className = 'w-4 h-4',
}) => {
  switch (platform) {
    case 'x':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case 'bluesky':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
        </svg>
      );
    case 'youtube':
      return <Tv className={className} />;
    case 'mastodon':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M21.327 8.566c0-4.339-2.843-5.61-2.843-5.61-1.433-.658-3.894-.935-6.451-.956h-.063c-2.557.021-5.016.298-6.45.956 0 0-2.843 1.272-2.843 5.61 0 .993-.019 2.181.012 3.441.103 4.243.778 8.425 4.701 9.463 1.809.479 3.362.579 4.612.51 2.268-.126 3.541-.809 3.541-.809l-.075-1.646s-1.621.511-3.441.449c-1.804-.062-3.707-.194-3.999-2.409a4.523 4.523 0 0 1-.04-.621s1.77.433 4.014.536c1.372.063 2.658-.08 3.965-.236 2.506-.299 4.688-1.843 4.962-3.254.434-2.223.398-5.424.398-5.424z" />
        </svg>
      );
    case 'reddit':
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
          <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701z" />
        </svg>
      );
  }
};

export const SocialPulsePage: React.FC = () => {
  const {
    socialPosts,
    socialPlatformCounts,
    loadingSocial,
    refreshSocialFeed,
    homeCountryCode,
    homeAdminRegion,
    homeCity,
    preferredLanguage,
    shareArticle,
    openCountryNews,
    pushToast,
  } = useWatch24();

  const [selectedPlatform, setSelectedPlatform] = useState<'ALL' | SocialPlatform>('ALL');
  const [sortBy, setSortBy] = useState<'local-first' | 'latest' | 'engagement'>('local-first');
  const [query, setQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [briefs, setBriefs] = useState<Record<string, string>>({});
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = socialPosts.filter((p) => {
      if (selectedPlatform !== 'ALL' && p.platform !== selectedPlatform) return false;
      if (!q) return true;
      return (
        p.content.toLowerCase().includes(q) ||
        (p.title || '').toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.authorHandle.toLowerCase().includes(q) ||
        (p.countryName || '').toLowerCase().includes(q) ||
        (p.city || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'latest') {
      list = [...list].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    } else if (sortBy === 'engagement') {
      list = [...list].sort((a, b) => b.engagementScore - a.engagementScore);
    }
    return list;
  }, [socialPosts, selectedPlatform, sortBy, query]);

  const handleAnalyzePost = async (post: SocialPost) => {
    if (briefs[post.id]) return;
    setAnalyzingId(post.id);
    try {
      const resp = await fetch('/api/ai/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: post.title || post.content.slice(0, 120),
          description: post.content,
          publisher: `${post.platformLabel} · ${post.authorName}`,
          countryName: post.countryName,
          language: preferredLanguage,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Analysis failed');
      setBriefs((prev) => ({ ...prev, [post.id]: json.summary }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to analyze post', 'error');
    } finally {
      setAnalyzingId(null);
    }
  };

  const activeLocationScope = homeCity
    ? `${homeCity}${homeAdminRegion ? `, ${homeAdminRegion}` : ''} · ${homeCountryCode}`
    : homeAdminRegion
    ? `${homeAdminRegion} · ${homeCountryCode}`
    : homeCountryCode !== 'GLOBAL'
    ? homeCountryCode
    : 'Worldwide';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-display">
            X &amp; Global Social Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time dispatches across X, Bluesky, Mastodon, Telegram, YouTube, and Reddit · Focus:{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">{activeLocationScope}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative w-64 sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter handle, city, keyword..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={() => refreshSocialFeed(true)}
            disabled={loadingSocial}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSocial ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Segmented Platform Filter Bar + Sort */}
      <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {PLATFORM_TABS.map((tab) => {
            const active = selectedPlatform === tab.id;
            const count = socialPlatformCounts[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedPlatform(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#11161F] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.id !== 'ALL' && <PlatformBadgeIcon platform={tab.id} className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <select
          aria-label="Sort social posts"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#11161F] border border-slate-200 dark:border-[#242C3A] rounded-lg text-slate-700 dark:text-slate-200"
        >
          <option value="local-first">Sort: Local-First → World</option>
          <option value="latest">Sort: Latest First</option>
          <option value="engagement">Sort: Highest Signal</option>
        </select>
      </div>

      {/* Feed Grid */}
      {loadingSocial && socialPosts.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl"
            />
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No social dispatches matched your active platform or keyword filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedPlatform('ALL');
              setQuery('');
            }}
            className="px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg cursor-pointer"
          >
            Show All Platforms
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPosts.map((post) => {
            const showMedia = Boolean(post.mediaUrl && !failedImages[post.id]);
            const brief = briefs[post.id];
            return (
              <article
                key={post.id}
                className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#1E2633] rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  {/* Author & Platform Header — Clean unboxed metadata */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {post.authorAvatar && !failedImages[`av-${post.id}`] ? (
                        <img
                          src={post.authorAvatar}
                          alt={post.authorName}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((p) => ({ ...p, [`av-${post.id}`]: true }))}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-[#242C3A] shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161C26] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                          <PlatformBadgeIcon platform={post.platform} className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {post.authorName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {post.authorHandle} · {post.platformLabel}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                      {formatRelativeTime(post.publishedAt)}
                    </span>
                  </div>

                  {/* Clean typographic geographic & cascade line */}
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                    {post.countryCode && post.countryCode !== 'GL' && post.countryCode !== 'UN' ? (
                      <button
                        type="button"
                        onClick={() => openCountryNews(post.countryCode!)}
                        className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {post.feedTierLabel || post.countryName}
                      </button>
                    ) : (
                      <span>{post.feedTierLabel || 'Global Social'}</span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{post.category}</span>
                  </div>

                  {post.title && (
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 leading-snug line-clamp-2 block"
                    >
                      {post.title}
                    </a>
                  )}

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-4">
                    {brief || post.content}
                  </p>

                  {showMedia && (
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2633] bg-slate-100 dark:bg-[#11161F]"
                    >
                      <img
                        src={post.mediaUrl}
                        alt={post.title || post.authorName}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [post.id]: true }))}
                        className="w-full h-40 object-cover"
                      />
                    </a>
                  )}
                </div>

                {/* Metrics & Actions */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E2633] flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                    {typeof post.metrics?.likes === 'number' && post.metrics.likes > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3" />
                        {post.metrics.likes.toLocaleString()}
                      </span>
                    )}
                    {typeof post.metrics?.reposts === 'number' && post.metrics.reposts > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Repeat2 className="w-3 h-3" />
                        {post.metrics.reposts.toLocaleString()}
                      </span>
                    )}
                    {typeof post.metrics?.replies === 'number' && post.metrics.replies > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" />
                        {post.metrics.replies.toLocaleString()}
                      </span>
                    )}
                    {typeof post.metrics?.views === 'number' && post.metrics.views > 0 && (
                      <span>{post.metrics.views.toLocaleString()} views</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAnalyzePost(post)}
                      disabled={analyzingId === post.id}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      {analyzingId === post.id ? 'Analyzing...' : 'AI Brief'}
                    </button>
                    <button
                      type="button"
                      onClick={() => shareArticle({ title: post.title || post.content.slice(0, 90), url: post.url })}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                      Share
                    </button>
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
