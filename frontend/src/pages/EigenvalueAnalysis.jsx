import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  LineChart,
  Line,
  Cell,
} from 'recharts';
import { Cpu, Calculator, RotateCcw, BookOpen, X } from 'lucide-react';
import { fetchDatasetInfo, fetchEigenAnalysis } from '../api/client';
import { LoadingState, ErrorState, FormulaBox } from '../components/UIStates';
import MoviePicker from '../components/MoviePicker';

export default function EigenvalueAnalysis() {
  const [genres, setGenres] = useState(['All']);
  const [preset, setPreset] = useState('top_popular');
  const [genre, setGenre] = useState('All');
  const [limit, setLimit] = useState(6);
  const [matrixMode, setMatrixMode] = useState('similarity');
  const [customMovies, setCustomMovies] = useState([]);
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  const [activeTab, setActiveTab] = useState('spectrum');
  const [showMath, setShowMath] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDatasetInfo()
      .then((info) => {
        if (info?.filters?.genres) setGenres(info.filters.genres);
      })
      .catch(() => {});
  }, []);

  const runEigen = (override = null) => {
    setLoading(true);
    setError('');
    const payload = override || {
      preset,
      genre,
      limit,
      matrix_mode: matrixMode,
      movie_ids:
        showCustomPicker && customMovies.length >= 2
          ? customMovies.map((m) => m.id)
          : undefined,
    };
    fetchEigenAnalysis(payload)
      .then(setData)
      .catch((err) => setError(err?.response?.data?.error || 'Eigen analysis failed.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runEigen({ preset: 'top_popular', genre: 'All', limit: 6, matrix_mode: 'similarity' });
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
    setMatrixMode('similarity');
    setCustomMovies([]);
    setShowCustomPicker(false);
    runEigen({ preset: 'top_popular', genre: 'All', limit: 6, matrix_mode: 'similarity' });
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
            className="input-field w-auto min-w-[155px]"
          >
            <option value="top_popular">Top Popular</option>
            <option value="top_rated">Top Rated</option>
            <option value="top_eigen">Top Global Eigen</option>
            <option value="diverse_classics">Diverse Classics</option>
            <option value="custom">Custom Selection</option>
          </select>

          <select
            disabled={showCustomPicker}
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="input-field w-auto min-w-[130px] disabled:opacity-50"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'All Genres' : g}
              </option>
            ))}
          </select>

          <select
            value={matrixMode}
            onChange={(e) => setMatrixMode(e.target.value)}
            className="input-field w-auto"
          >
            <option value="similarity">R = S (Similarity)</option>
            <option value="adjacency">R = S − I (Affinity)</option>
          </select>

          <select
            disabled={showCustomPicker}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="input-field w-auto disabled:opacity-50"
          >
            {[5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                {n} Movies
              </option>
            ))}
          </select>

          <button onClick={() => runEigen()} className="btn-primary">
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
              placeholder="Pick 2–10 movies..."
            />
          </div>
        )}
      </div>

      {showMath && (
        <div className="grid gap-3 md:grid-cols-3">
          <FormulaBox
            title="1. Eigenvalue Equation"
            formula="R v = λ v,   R = Rᵀ"
            explanation="Symmetric matrices guarantee real eigenvalues and orthogonal eigenvectors."
          />
          <FormulaBox
            title="2. Dominant Eigenpair"
            formula="R v₁ = λ₁ v₁"
            explanation="By Perron-Frobenius, v₁ gives positive centrality scores for connected movies."
          />
          <FormulaBox
            title="3. Normalized Score"
            formula="Score_i = v₁[i] / Σ_j v₁[j]"
            explanation="Scales the dominant eigenvector into percentage importance shares."
          />
        </div>
      )}

      {loading && <LoadingState message="Solving symmetric eigenproblem..." />}
      {error && <ErrorState message={error} onRetry={() => runEigen()} />}

      {!loading && !error && data && (
        <>
          {/* Compact Eigen Summary Strip */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="glass-card border-violet-500/30 p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-violet-400">
                <Cpu className="h-3.5 w-3.5" /> Dominant Eigenvalue (λ₁)
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {data.dominant_eigenvalue}
              </div>
              <div className="text-[11px] text-slate-400">
                Largest eigenvalue of R ({data.count} × {data.count})
              </div>
            </div>

            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Top Eigenvector Centrality</div>
              <div className="mt-1 truncate text-lg font-bold text-slate-900 dark:text-white">
                {data.ranked_scores[0]?.title || '—'}
              </div>
              <div className="text-[11px] font-mono text-cyan-400">
                {data.ranked_scores[0]?.normalized_pct ?? 0}% normalized share
              </div>
            </div>

            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Eigenpairs Computed</div>
              <div className="mt-1 font-mono text-lg font-bold text-blue-400">
                {data.eigenvalues.length} real eigenvalues
              </div>
              <div className="text-[11px] text-slate-400">
                Symmetric matrix R v = λ v
              </div>
            </div>
          </div>

          {/* Clean Sub-Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
            <button
              onClick={() => setActiveTab('spectrum')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === 'spectrum'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
              }`}
            >
              Eigenvalues & Importance Scores
            </button>
            <button
              onClick={() => setActiveTab('matrix')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === 'matrix'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
              }`}
            >
              Relationship Matrix & Power Iteration
            </button>
          </div>

          {activeTab === 'spectrum' && (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="glass-card p-5">
                  <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    Eigenvalue Spectrum (λ₁ highlighted)
                  </h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.eigenvalues}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0d1126',
                            border: '1px solid rgba(139,92,246,0.35)',
                            borderRadius: '12px',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="value" name="Eigenvalue" radius={[6, 6, 0, 0]}>
                          {data.eigenvalues.map((entry, idx) => (
                            <Cell
                              key={idx}
                              fill={entry.is_dominant ? '#8b5cf6' : '#3b82f6'}
                              fillOpacity={entry.is_dominant ? 1 : 0.6}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="glass-card p-5">
                  <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    Normalized Eigenvector Importance (%)
                  </h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.ranked_scores} layout="vertical" margin={{ left: 15 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} unit="%" />
                        <YAxis
                          type="category"
                          dataKey="title"
                          width={175}
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0d1126',
                            border: '1px solid rgba(59,130,246,0.35)',
                            borderRadius: '12px',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="normalized_pct"
                          name="Importance Share (%)"
                          fill="#06b6d4"
                          radius={[0, 6, 6, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="glass-card p-5 overflow-x-auto">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                  Dominant Eigenvector Table (v₁)
                </h3>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-white/10 dark:text-slate-400">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 pr-3">Movie</th>
                      <th className="py-2 pr-3 text-right">Raw v₁[i]</th>
                      <th className="py-2 pr-3 text-right">L1 Normalized</th>
                      <th className="py-2 text-right">Share (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ranked_scores.map((m) => (
                      <tr key={m.id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="py-2 pr-3 font-mono font-bold text-violet-400">
                          #{m.eigen_rank}
                        </td>
                        <td className="py-2 pr-3 font-semibold">{m.title}</td>
                        <td className="py-2 pr-3 text-right font-mono">{m.raw_v1.toFixed(4)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-blue-400">
                          {m.normalized_l1.toFixed(4)}
                        </td>
                        <td className="py-2 text-right font-mono font-bold text-cyan-400">
                          {m.normalized_pct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'matrix' && (
            <div className="space-y-5">
              <div className="glass-card p-5 overflow-x-auto">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                  {data.matrix_mode_label}
                </h3>
                <table className="w-full border-collapse font-mono text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10">
                      <th className="p-2 text-left font-sans">Movie</th>
                      {data.movies.map((m, j) => (
                        <th key={m.id} className="p-2 text-center text-slate-400" title={m.title}>
                          M{j + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.relationship_matrix.map((row, i) => (
                      <tr key={data.movies[i].id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="min-w-[160px] max-w-[240px] whitespace-normal break-words p-2 font-sans font-semibold leading-snug">
                          M{i + 1}. {data.movies[i].title}
                        </td>
                        {row.map((val, j) => (
                          <td
                            key={j}
                            className={`p-2 text-center ${
                              i === j
                                ? 'font-bold text-violet-400'
                                : val > 0.5
                                ? 'text-blue-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {val.toFixed(3)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="glass-card p-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                  Power Iteration Convergence to λ₁ ({data.dominant_eigenvalue})
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.power_iteration}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="iteration" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0d1126',
                          border: '1px solid rgba(139,92,246,0.35)',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="rayleigh_lambda"
                        name="Rayleigh λ^(t)"
                        stroke="#8b5cf6"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
