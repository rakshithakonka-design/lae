import React, { useEffect, useState } from 'react';
import { Film, Star } from 'lucide-react';

const GENRE_THEMES = {
  Action: 'from-rose-600 via-orange-600 to-amber-700',
  Adventure: 'from-amber-600 via-orange-600 to-yellow-700',
  Animation: 'from-cyan-500 via-blue-600 to-indigo-700',
  Comedy: 'from-amber-500 via-pink-500 to-rose-600',
  Crime: 'from-slate-800 via-red-900 to-zinc-950',
  Documentary: 'from-emerald-600 via-teal-700 to-slate-900',
  Drama: 'from-indigo-700 via-purple-800 to-slate-950',
  Family: 'from-sky-500 via-indigo-500 to-purple-600',
  Fantasy: 'from-violet-600 via-fuchsia-700 to-indigo-900',
  History: 'from-stone-700 via-amber-900 to-slate-950',
  Horror: 'from-red-900 via-zinc-900 to-black',
  Music: 'from-fuchsia-600 via-purple-600 to-blue-700',
  Mystery: 'from-slate-900 via-indigo-950 to-violet-950',
  Romance: 'from-pink-600 via-rose-600 to-purple-800',
  'Science Fiction': 'from-blue-600 via-indigo-700 to-violet-900',
  Thriller: 'from-zinc-800 via-slate-900 to-blue-950',
  War: 'from-neutral-800 via-stone-800 to-red-950',
  Western: 'from-amber-800 via-orange-900 to-stone-950',
};

export default function MoviePosterArt({
  title,
  releaseYear,
  genres = [],
  voteAverage,
  director,
  posterUrl = '',
  compact = false,
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [posterUrl]);

  const primary = genres[0] || 'Drama';
  const gradient = GENRE_THEMES[primary] || 'from-violet-700 via-blue-800 to-slate-950';
  const resolvedPosterUrl = React.useMemo(() => {
    if (!posterUrl) return '';
    if (posterUrl.startsWith('http://') || posterUrl.startsWith('https://')) return posterUrl;
    const base = import.meta.env.BASE_URL || './';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    const cleanPath = posterUrl.startsWith('/') ? posterUrl.slice(1) : posterUrl;
    return `${cleanBase}${cleanPath}`;
  }, [posterUrl]);
  const hasPoster = Boolean(resolvedPosterUrl) && !imgError;

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${gradient} text-white shadow-inner select-none ${
        compact ? 'h-24 w-16 shrink-0' : 'aspect-[2/3] w-full'
      } ${className}`}
    >
      {hasPoster ? (
        <>
          <img
            src={resolvedPosterUrl}
            alt={`${title} poster`}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
          {!compact && voteAverage !== undefined && (
            <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur-sm">
              <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
              {Number(voteAverage).toFixed(1)}
            </span>
          )}
        </>
      ) : (
        <>
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
          <div className="absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-black/40 blur-xl" />

          <div className="relative z-10 flex h-full flex-col justify-between p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm">
                <Film className="h-2.5 w-2.5 text-violet-300" />
                {compact ? releaseYear || '—' : primary}
              </span>
              {!compact && voteAverage !== undefined && (
                <span className="inline-flex items-center gap-1 rounded-md bg-black/45 px-1.5 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur-sm">
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  {Number(voteAverage).toFixed(1)}
                </span>
              )}
            </div>

            <div>
              {!compact && releaseYear > 0 && (
                <p className="mb-1 font-mono text-[10px] font-semibold tracking-widest text-white/75">
                  {releaseYear}
                </p>
              )}
              <h4
                className={`font-extrabold leading-tight tracking-tight text-white drop-shadow ${
                  compact ? 'line-clamp-2 text-[10px]' : 'line-clamp-3 text-base'
                }`}
              >
                {title}
              </h4>
              {!compact && director && (
                <p className="mt-1.5 truncate text-[11px] font-medium text-white/75">
                  Dir. {director}
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
