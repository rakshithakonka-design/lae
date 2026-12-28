import React, { useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Star,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { fetchDatasetInfo, fetchMovies } from '../api/client';
import { LoadingState, ErrorState } from '../components/UIStates';
import MoviePosterArt from '../components/MoviePosterArt';

const DEFAULT_FILTERS = {
  search: '',
  genre: 'All',
  min_rating: 0,
  min_year: 1916,
  max_year: 2017,
  sort_by: 'popularity',
  order: 'desc',
};

export default function MovieExplorer({ onOpenMovie, onRecommendMovie }) {
  const [genres, setGenres] = useState(['All']);
  const [yearBounds, setYearBounds] = useState([1916, 2017]);
  const [draft, setDraft] = useState(DEFAULT_FILTERS);
  const [applied, setApplied] = useState(DEFAULT_FILTERS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDatasetInfo()
      .then((info) => {
        if (info?.filters?.genres) setGenres(info.filters.genres);
        if (info?.filters?.min_year && info?.filters?.max_year) {
          setYearBounds([info.filters.min_year, info.filters.max_year]);
          setDraft((prev) => ({
            ...prev,
            min_year: info.filters.min_year,
            max_year: info.filters.max_year,
          }));
          setApplied((prev) => ({
            ...prev,
            min_year: info.filters.min_year,
            max_year: info.filters.max_year,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const loadMovies = (filtersToUse = applied, targetPage = page) => {
    setLoading(true);
    setError('');
    fetchMovies({ ...filtersToUse, page: targetPage, per_page: 16 })
      .then(setResult)
      .catch((err) => setError(err?.message || 'Failed to fetch movies.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMovies(applied, page);
  }, [applied, page]);

  const handleApply = (e) => {
    if (e) e.preventDefault();
    setPage(1);
    setApplied({ ...draft });
  };

  const handleReset = () => {
    const resetState = {
      ...DEFAULT_FILTERS,
      min_year: yearBounds[0],
      max_year: yearBounds[1],
    };
    setDraft(resetState);
    setPage(1);
    setApplied(resetState);
  };

  return (
    <div className="space-y-5">
      {/* Compact Toolbar */}
      <form onSubmit={handleApply} className="glass-card p-4 space-y-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={draft.search}
              onChange={(e) => setDraft({ ...draft, search: e.target.value })}
              placeholder="Search movies or directors..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={draft.genre}
            onChange={(e) => setDraft({ ...draft, genre: e.target.value })}
            className="input-field md:w-44"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'All Genres' : g}
              </option>
            ))}
          </select>

          <select
            value={draft.sort_by}
            onChange={(e) => setDraft({ ...draft, sort_by: e.target.value })}
            className="input-field md:w-44"
          >
            <option value="popularity">Most Popular</option>
            <option value="vote_average">Highest Rated</option>
            <option value="eigen_score">Eigenvector Score</option>
            <option value="release_year">Release Year</option>
            <option value="title">Title (A–Z)</option>
          </select>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`btn-secondary px-3 ${
                showAdvanced ? 'border-violet-500/50 text-violet-400' : ''
              }`}
              title="More filters"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button type="submit" className="btn-primary">
              Search
            </button>
            <button type="button" onClick={handleReset} className="btn-secondary px-3" title="Reset">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid gap-4 border-t border-slate-200 pt-3 dark:border-white/10 sm:grid-cols-3">
            <div>
              <label className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Minimum Rating</span>
                <span className="font-mono text-amber-400">★ {Number(draft.min_rating).toFixed(1)}+</span>
              </label>
              <input
                type="range"
                min="0"
                max="9"
                step="0.5"
                value={draft.min_rating}
                onChange={(e) => setDraft({ ...draft, min_rating: parseFloat(e.target.value) })}
                className="w-full accent-violet-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                From Year
              </label>
              <input
                type="number"
                min={yearBounds[0]}
                max={yearBounds[1]}
                value={draft.min_year}
                onChange={(e) => setDraft({ ...draft, min_year: Number(e.target.value) })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                To Year
              </label>
              <input
                type="number"
                min={yearBounds[0]}
                max={yearBounds[1]}
                value={draft.max_year}
                onChange={(e) => setDraft({ ...draft, max_year: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>
        )}
      </form>

      {loading && <LoadingState message="Loading movies..." />}
      {error && <ErrorState message={error} onRetry={() => loadMovies(applied, page)} />}

      {!loading && !error && result && (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {result.total.toLocaleString()} movies found
            </span>
            <span>
              Page {result.page} of {result.total_pages}
            </span>
          </div>

          {result.items.length === 0 ? (
            <div className="glass-card p-10 text-center text-sm text-slate-400">
              No movies match your filters. Click Reset to view all movies.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {result.items.map((movie) => (
                <div
                  key={movie.id}
                  onClick={() => onOpenMovie(movie.id)}
                  className="glass-card group cursor-pointer p-3 hover:-translate-y-0.5 hover:border-violet-500/40"
                >
                  <MoviePosterArt
                    title={movie.title}
                    releaseYear={movie.release_year}
                    genres={movie.genres}
                    voteAverage={movie.vote_average}
                    director={movie.director}
                    posterUrl={movie.poster_url}
                  />

                  <div className="mt-3 space-y-1.5">
                    <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-violet-400 dark:text-white">
                      {movie.title}
                    </h3>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {movie.genres.slice(0, 2).join(' · ') || 'Uncategorized'}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 dark:border-white/10">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500 dark:text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400" /> {movie.vote_average}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRecommendMovie(movie);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-600 transition hover:bg-violet-500/20 dark:text-violet-300"
                    >
                      <Sparkles className="h-3 w-3" /> Similar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {result.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary py-2 text-xs disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <span className="font-mono text-xs text-slate-400">
                {page} / {result.total_pages}
              </span>
              <button
                disabled={page >= result.total_pages}
                onClick={() => setPage((p) => Math.min(result.total_pages, p + 1))}
                className="btn-secondary py-2 text-xs disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
