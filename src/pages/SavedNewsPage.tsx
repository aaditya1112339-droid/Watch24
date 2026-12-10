import React, { useState } from 'react';
import { Bookmark, ExternalLink, Search, Share2, Trash2 } from 'lucide-react';
import { ArticleThumbnail } from '../components/ArticleThumbnail';
import { useWatch24 } from '../context/Watch24Context';

export const SavedNewsPage: React.FC = () => {
  const { savedArticles, toggleSaveArticle, shareArticle, setActivePage } = useWatch24();
  const [search, setSearch] = useState('');

  const filtered = savedArticles.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.publisher.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Saved News Library</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Bookmarked articles and intelligence briefings preserved for quick reference.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved articles..."
            className="pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {savedArticles.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <Bookmark className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">No saved articles yet</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Bookmark headlines from the Global Dashboard or Headlines explorer to build your reading list.
          </p>
          <button
            type="button"
            onClick={() => setActivePage('headlines')}
            className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
          >
            Browse Headlines
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((art) => (
            <div
              key={art.id}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex gap-3.5"
            >
              <ArticleThumbnail src={art.imageUrl} alt={art.title} category={art.category} className="w-24 h-20 rounded-lg" />
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {art.category} · {art.publisher}
                  </div>
                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 leading-snug line-clamp-2"
                  >
                    {art.title}
                  </a>
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => shareArticle(art)}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaveArticle(art)}
                      className="inline-flex items-center gap-1 text-red-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium hover:underline"
                  >
                    Original Source
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
