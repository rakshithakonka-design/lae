import React, { useEffect, useState } from 'react';
import {
  X,
  Star,
  Flame,
  Calendar,
  Clock,
  DollarSign,
  Users,
  Sparkles,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import { fetchMovieDetail } from '../api/client';
import MoviePosterArt from './MoviePosterArt';

export default function MovieDetailModal({ movieId, onClose, onRecommend }) {
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!movieId) return;
    let active = true;
    setLoading(true);
    setError('');
    fetchMovieDetail(movieId)
      .then((data) => {
        if (active) setMovie(data);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.error || 'Failed to load movie details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [movieId]);

  if (!movieId) return null;

  const formatMoney = (val) =>
    val && val > 0 ? `$${Number(val).toLocaleString()}` : 'Not disclosed';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-indigo-500/30 bg-white p-6 shadow-2xl dark:bg-[#0d1126]">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        {loading && (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">{error}</div>
        )}

        {!loading && !error && movie && (
          <div className="space-y-6">
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="w-full sm:w-44 shrink-0">
                <MoviePosterArt
                  title={movie.title}
                  releaseYear={movie.release_year}
                  genres={movie.genres}
                  voteAverage={movie.vote_average}
                  director={movie.director}
                  posterUrl={movie.poster_url}
                />
              </div>

              <div className="flex-1 space-y-3 pr-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-violet-600 dark:text-violet-300">
                    Rank #{movie.default_rank}
                  </span>
                  <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-blue-600 dark:text-blue-300">
                    TMDB ID: {movie.id}
                  </span>
                </div>

                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {movie.title}
                </h2>
                {movie.tagline && (
                  <p className="text-sm italic text-slate-500 dark:text-slate-400">
                    “{movie.tagline}”
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {movie.genres?.map((g) => (
                    <span
                      key={g}
                      className="rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-200"
                    >
                      {g}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-white/5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Star className="h-3.5 w-3.5 text-amber-400" /> Rating
                    </div>
                    <div className="mt-0.5 text-sm font-bold">
                      {movie.vote_average} <span className="text-xs font-normal text-slate-400">({movie.vote_count.toLocaleString()})</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-white/5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Flame className="h-3.5 w-3.5 text-orange-400" /> Popularity
                    </div>
                    <div className="mt-0.5 text-sm font-bold">{movie.popularity}</div>
                  </div>
                  <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-white/5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Cpu className="h-3.5 w-3.5 text-violet-400" /> Eigen Score
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-violet-600 dark:text-violet-300">
                      {movie.eigen_score.toFixed(4)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-white/5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5 text-blue-400" /> Runtime
                    </div>
                    <div className="mt-0.5 text-sm font-bold">{movie.runtime} min</div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Overview
              </h3>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {movie.overview || 'No overview available in dataset.'}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-white/10">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Users className="h-3.5 w-3.5 text-violet-400" /> Cast & Crew
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Director:</strong>{' '}
                  {movie.director || 'N/A'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Top Cast:</strong>{' '}
                  {movie.cast?.length ? movie.cast.join(', ') : 'N/A'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-white/10">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-400" /> Production & Release
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Release Date:</strong>{' '}
                  {movie.release_date || 'Unknown'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Budget / Revenue:</strong>{' '}
                  {formatMoney(movie.budget)} / {formatMoney(movie.revenue)}
                </p>
              </div>
            </div>

            {movie.keywords?.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Dataset Keywords
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {movie.keywords.slice(0, 14).map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
              {movie.homepage ? (
                <a
                  href={movie.homepage}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Official Movie Homepage <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="text-xs text-slate-400">
                  <Calendar className="mr-1 inline h-3.5 w-3.5" />
                  TMDB 5000 Verified Record
                </span>
              )}

              {onRecommend && (
                <button
                  onClick={() => {
                    onRecommend(movie);
                    onClose();
                  }}
                  className="btn-primary"
                >
                  <Sparkles className="h-4 w-4" />
                  Find Similar Movies
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
