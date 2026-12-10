import React, { useState } from 'react';
import { Globe2, Newspaper } from 'lucide-react';

interface ArticleThumbnailProps {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
}

export const ArticleThumbnail: React.FC<ArticleThumbnailProps> = ({
  src,
  alt,
  category,
  className = 'w-24 h-16 rounded-lg',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-slate-100 to-blue-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700/80 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 shrink-0 overflow-hidden select-none`}
        aria-label={alt}
      >
        {category === 'Natural disasters' ? (
          <Globe2 className="w-5 h-5 text-blue-500/80" />
        ) : (
          <Newspaper className="w-5 h-5 text-blue-500/80" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shrink-0`}
      loading="lazy"
    />
  );
};
