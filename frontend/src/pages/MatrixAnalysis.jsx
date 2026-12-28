import React, { useEffect, useState } from 'react';
import { Calculator, RotateCcw, BookOpen, X } from 'lucide-react';
import { fetchDatasetInfo, fetchMatrixAnalysis } from '../api/client';
import { LoadingState, ErrorState, FormulaBox } from '../components/UIStates';
import MoviePicker from '../components/MoviePicker';

export default function MatrixAnalysis() {
  const [genres, setGenres] = useState(['All']);
  const [preset, setPreset] = useState('top_popular');
  const [genre, setGenre] = useState('All');
  const [limit, setLimit] = useState(6);
  const [customMovies, setCustomMovies] = useState([]);
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  const [activeTab, setActiveTab] = useState('heatmap');
  const [showMath, setShowMath] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCell, setSelectedCell] = useState(null);

  useEffect(() => {
    fetchDatasetInfo()
      .then((info) => {
        if (info?.filters?.genres) setGenres(info.filters.genres);
      })
      .catch(() => {});
  }, []);

  const runAnalysis = (overrideParams = null) => {
    setLoading(true);
    setError('');
    setSelectedCell(null);
    const payload = overrideParams || {
      preset,
      genre,
      limit,
      movie_ids:
        showCustomPicker && customMovies.length >= 2
          ? customMovies.map((m) => m.id)
          : undefined,
    };
    fetchMatrixAnalysis(payload)
      .then(setData)
      .catch((err) => setError(err?.response?.data?.error || 'Failed to compute matrices.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runAnalysis({ preset: 'top_popular', genre: 'All', limit: 6 });
  }, []);

  const handleToggleMovie = (movie) => {
    setCustomMovies((prev) =>
      prev.some((m) => m.id === movie.id)
        ? prev.filter((m) => m.id !== movie.id)
        : [...prev, movie].slice(0, 10)
    );
  };

  const handleReset = () => {
    setPreset('top_popular');
    setGenre('All');
    setLimit(6);
    setCustomMovies([]);
    setShowCustomPicker(false);
    runAnalysis({ preset: 'top_popular', genre: 'All', limit: 6 });
  };

  const getHeatColor = (val) => {
    const alpha = Math.max(0.1, Math.min(1, val));
    if (val >= 0.999) return 'rgba(139, 92, 246, 0.85)';
    if (val > 0.6) return `rgba(59, 130, 246, ${0.35 + alpha * 0.55})`;
    return `rgba(99, 102, 241, ${alpha * 0.65})`;
  };

  return (
    <div className="space-y-5">
      {/* Compact Controls */}
      <div className="glass-card relative z-30 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={showCustomPicker ? 'custom' : preset}
            onChange={(e) => {
              if (e.target.value === 'custom') setShowCustomPicker(true);
              else {
                setShowCustomPicker(false);
                setPreset(e.target.value);
              }
            }}
            className="input-field w-auto min-w-[170px]"
          >
            <option value="top_popular">Top Popular Movies</option>
            <option value="top_rated">Top Rated Movies</option>
            <option value="top_eigen">Top Eigenvector</option>
            <option value="diverse_classics">Diverse Classics</option>
            <option value="custom">Custom Selection</option>
          </select>

          <select
            disabled={showCustomPicker}
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="input-field w-auto min-w-[140px] disabled:opacity-50"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'All Genres' : g}
              </option>
            ))}
          </select>

          <select
            disabled={showCustomPicker}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="input-field w-auto disabled:opacity-50"
          >
            {[5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                {n} × {n} Matrix
              </option>
            ))}
          </select>

          <button onClick={() => runAnalysis()} className="btn-primary">
            <Calculator className="h-4 w-4" /> Calculate
          </button>
          <button onClick={handleReset} className="btn-secondary px-3" title="Reset">
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowMath((v) => !v)}
            className="btn-secondary ml-auto text-xs"
          >
            <BookOpen className="h-4 w-4 text-violet-400" />
            {showMath ? 'Hide Formulas' : 'Show Formulas'}
          </button>
        </div>

        {showCustomPicker && (
          <div className="space-y-2.5 border-t border-slate-200 pt-3 dark:border-white/10">
            {customMovies.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {customMovies.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-1 text-xs font-medium text-violet-600 dark:text-violet-200"
                  >
                    {m.title}
                    <button onClick={() => handleToggleMovie(m)}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <MoviePicker
              multi
              selectedIds={customMovies.map((m) => m.id)}
              onToggleMulti={handleToggleMovie}
              maxSelect={10}
              placeholder="Add 2–10 movies for custom matrix..."
            />
          </div>
        )}
      </div>

      {showMath && (
        <div className="grid gap-3 md:grid-cols-2">
          <FormulaBox
            title="Movie Feature Matrix (F)"
            formula="F ∈ ℝ^(N × D),   f̂_i = f_i / ||f_i||₂"
            explanation="20 genre flags + 100 TF-IDF keywords + 5 scaled numeric attributes, L2-normalized per row."
          />
          <FormulaBox
            title="Cosine Similarity Matrix (S)"
            formula="S = F̂ F̂ᵀ,   S_ij = cos(θ_ij) ∈ [0, 1]"
            explanation="Symmetric dot-product matrix measuring similarity between every pair of movies."
          />
        </div>
      )}

      {/* View Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
        <button
          onClick={() => setActiveTab('heatmap')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'heatmap'
              ? 'bg-violet-600 text-white'
              : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
          }`}
        >
          Similarity Heatmap
        </button>
        <button
          onClick={() => setActiveTab('features')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'features'
              ? 'bg-violet-600 text-white'
              : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
          }`}
        >
          Feature Matrix ({data?.count || limit} × {data?.feature_columns?.length || '…'})
        </button>
      </div>

      {loading && <LoadingState message="Calculating matrices..." />}
      {error && <ErrorState message={error} onRetry={() => runAnalysis()} />}

      {!loading && !error && data && activeTab === 'heatmap' && (
        <div className="space-y-5">
          <div className="glass-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any cell to inspect similarity. Mean off-diagonal:{' '}
                <strong className="font-mono text-blue-400">
                  {data.mean_off_diagonal_similarity}
                </strong>
              </p>
              {selectedCell && (
                <div className="rounded-lg bg-blue-500/15 px-3 py-1.5 text-xs text-blue-500 dark:text-blue-300">
                  <strong>{selectedCell.rowTitle}</strong> ↔ <strong>{selectedCell.colTitle}</strong>:{' '}
                  <span className="font-mono font-bold">
                    {(selectedCell.value * 100).toFixed(1)}%
                  </span>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="min-w-[160px] p-2.5 text-left align-bottom text-slate-400">
                      Movie
                    </th>
                    {data.movies.map((m) => (
                      <th
                        key={m.id}
                        className="min-w-[105px] max-w-[155px] whitespace-normal break-words px-2 py-2.5 text-center align-bottom text-[11px] font-semibold leading-snug text-slate-600 dark:text-slate-300"
                        title={m.title}
                      >
                        {m.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.similarity_matrix.map((row, i) => (
                    <tr key={data.movies[i].id}>
                      <td className="min-w-[160px] max-w-[230px] whitespace-normal break-words p-2.5 font-semibold leading-snug text-slate-900 dark:text-white">
                        {data.movies[i].title}
                      </td>
                      {row.map((val, j) => (
                        <td key={j} className="p-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCell({
                                rowTitle: data.movies[i].title,
                                colTitle: data.movies[j].title,
                                value: val,
                              })
                            }
                            style={{ backgroundColor: getHeatColor(val) }}
                            className="w-full rounded-lg py-2 text-center font-mono text-[11px] font-semibold text-white transition hover:ring-2 hover:ring-white/80"
                          >
                            {val.toFixed(2)}
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-card p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Most Similar Pairs in Subset
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {data.top_pairs.slice(0, 6).map((pair, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 p-3 text-xs dark:border-white/5"
                >
                  <div className="min-w-0">
                    <div className="whitespace-normal break-words font-semibold">{pair.movie_a}</div>
                    <div className="whitespace-normal break-words text-slate-400">↔ {pair.movie_b}</div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-blue-500/15 px-2 py-1 font-mono font-bold text-blue-400">
                    {pair.similarity_pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && !error && data && activeTab === 'features' && (
        <div className="glass-card p-5 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10">
                <th className="sticky left-0 bg-white p-2 text-left font-bold dark:bg-[#0d1126]">
                  Movie
                </th>
                {data.feature_columns.map((col) => (
                  <th
                    key={col}
                    className="whitespace-nowrap px-2.5 py-2 text-center font-mono text-[10px] text-slate-400"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.feature_matrix.map((row, idx) => (
                <tr
                  key={data.movies[idx].id}
                  className="border-b border-slate-100 dark:border-white/5"
                >
                  <td className="sticky left-0 min-w-[160px] max-w-[230px] whitespace-normal break-words bg-white p-2.5 font-semibold leading-snug dark:bg-[#0d1126]">
                    {data.movies[idx].title}
                  </td>
                  {row.map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-2.5 py-2 text-center font-mono text-[11px] ${
                        val > 0
                          ? 'font-semibold text-violet-500 dark:text-violet-300'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {val.toFixed(2)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
