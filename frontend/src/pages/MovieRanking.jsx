import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Calculator,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import { fetchDatasetInfo, fetchRankings } from '../api/client';
import { LoadingState, ErrorState } from '../components/UIStates';
import MoviePosterArt from '../components/MoviePosterArt';

const DEFAULT_WEIGHTS = { w_eigen: 30, w_rating: 40, w_popularity: 30 };

export default function MovieRanking({ onOpenMovie }) {
  const [genres, setGenres] = useState(['All']);
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [genre, setGenre] = useState('All');
  const [minRating, setMinRating] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState('table');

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

  const calculateRankings = (overrides = {}) => {
    setLoading(true);
    setError('');
    const payload = {
      w_eigen: (overrides.w_eigen ?? weights.w_eigen) / 100,
      w_rating: (overrides.w_rating ?? weights.w_rating) / 100,
      w_popularity: (overrides.w_popularity ?? weights.w_popularity) / 100,
      genre: overrides.genre ?? genre,
      min_rating: overrides.min_rating ?? minRating,
      search: overrides.search ?? search,
      page: overrides.page ?? page,
      per_page: 20,
    };
    fetchRankings(payload)
      .then(setData)
      .catch((err) => setError(err?.message || 'Failed to compute rankings.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    calculateRankings({ page: 1 });
  }, []);

  const handleReset = () => {
    setWeights(DEFAULT_WEIGHTS);
    setGenre('All');
    setMinRating(0);
    setSearch('');
    setPage(1);
    calculateRankings({
      w_eigen: DEFAULT_WEIGHTS.w_eigen,
      w_rating: DEFAULT_WEIGHTS.w_rating,
      w_popularity: DEFAULT_WEIGHTS.w_popularity,
      genre: 'All',
      min_rating: 0,
      search: '',
      page: 1,
    });
  };

  const totalRaw = Math.max(weights.w_eigen + weights.w_rating + weights.w_popularity, 1);
  const pctEigen = ((weights.w_eigen / totalRaw) * 100).toFixed(0);
  const pctRating = ((weights.w_rating / totalRaw) * 100).toFixed(0);
  const pctPop = ((weights.w_popularity / totalRaw) * 100).toFixed(0);

  return (
    <div className="space-y-5">
      {/* Unified Weights & Filter Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          calculateRankings({ page: 1 });
        }}
        className="glass-card p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            Ranking Weights
          </span>
          <span className="rounded-lg bg-violet-500/10 px-2.5 py-1 font-mono text-xs text-violet-600 dark:text-violet-300">
            Score = {pctEigen}% Eigen + {pctRating}% Rating + {pctPop}% Popularity
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-violet-500 dark:text-violet-300">Eigenvector Importance</span>
              <span className="font-mono font-semibold">{pctEigen}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={weights.w_eigen}
              onChange={(e) => setWeights({ ...weights, w_eigen: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-amber-500 dark:text-amber-300">Bayesian Rating</span>
              <span className="font-mono font-semibold">{pctRating}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={weights.w_rating}
              onChange={(e) => setWeights({ ...weights, w_rating: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-blue-500 dark:text-blue-300">Popularity</span>
              <span className="font-mono font-semibold">{pctPop}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={weights.w_popularity}
              onChange={(e) => setWeights({ ...weights, w_popularity: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-slate-200 pt-3 dark:border-white/10 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter movies by title..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="input-field md:w-40"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'All Genres' : g}
              </option>
            ))}
          </select>

          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="input-field md:w-36"
          >
            <option value={0}>Any Rating</option>
            <option value={6}>★ 6.0+</option>
            <option value={7}>★ 7.0+</option>
            <option value={7.5}>★ 7.5+</option>
            <option value={8}>★ 8.0+</option>
          </select>

          <div className="flex gap-2">
            <button type="submit" className="btn-primary">
              <Calculator className="h-4 w-4" /> Calculate
            </button>
            <button type="button" onClick={handleReset} className="btn-secondary px-3" title="Reset">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </form>

      {/* Clean View Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-white/10">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('table')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'table'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
            }`}
          >
            Ranking Table
          </button>
          <button
            onClick={() => setActiveTab('chart')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'chart'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
            }`}
          >
            Top 10 Score Breakdown
          </button>
        </div>
        {data && (
          <span className="text-xs text-slate-400">
            {data.total.toLocaleString()} movies
          </span>
        )}
      </div>

      {loading && <LoadingState message="Calculating rankings..." />}
      {error && <ErrorState message={error} onRetry={() => calculateRankings()} />}

      {!loading && !error && data && activeTab === 'table' && (
        <div className="glass-card p-5 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Rank</th>
                  <th className="py-2.5 pr-3">Movie</th>
                  <th className="py-2.5 pr-3 text-right">Rating</th>
                  <th className="py-2.5 pr-3 text-right">Popularity</th>
                  <th className="py-2.5 pr-3 text-right text-violet-400">Eigen Score</th>
                  <th className="py-2.5 text-right text-blue-400">Final Score</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onOpenMovie(m.id)}
                    className="cursor-pointer border-b border-slate-100 transition hover:bg-violet-500/5 dark:border-white/5 dark:hover:bg-white/[0.04]"
                  >
                    <td className="py-2.5 pr-3 font-mono font-bold text-violet-500 dark:text-violet-300">
                      #{m.filtered_rank}
                      {m.filtered_rank !== m.rank && (
                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                          (#{m.rank})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-3">
                        <MoviePosterArt
                          title={m.title}
                          releaseYear={m.release_year}
                          genres={m.genres}
                          posterUrl={m.poster_url}
                          compact
                          className="!h-12 !w-8 rounded-md"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white">{m.title}</div>
                          <div className="text-[11px] text-slate-400">
                            {m.release_year || '—'} · {m.genres.slice(0, 2).join(', ')}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-amber-500 dark:text-amber-300">
                      ★ {m.vote_average}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">{m.popularity}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-violet-500 dark:text-violet-300">
                      {m.eigen_score.toFixed(4)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold text-blue-600 dark:text-blue-300">
                      {m.final_score.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                disabled={page <= 1}
                onClick={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
                  calculateRankings({ page: next });
                }}
                className="btn-secondary py-2 text-xs disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="font-mono text-xs text-slate-400">
                {page} / {data.total_pages}
              </span>
              <button
                disabled={page >= data.total_pages}
                onClick={() => {
                  const next = Math.min(data.total_pages, page + 1);
                  setPage(next);
                  calculateRankings({ page: next });
                }}
                className="btn-secondary py-2 text-xs disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && data && activeTab === 'chart' && (
        <div className="glass-card p-5">
          <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Top 10 Ranked Movies — Score Contribution
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Eigenvector centrality (structural importance) vs. rating and popularity contributions.
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.top_10_chart}
                margin={{ top: 5, right: 20, left: 0, bottom: 45 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis
                  dataKey="title"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0d1126',
                    border: '1px solid rgba(139,92,246,0.35)',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend verticalAlign="top" height={32} />
                <Bar dataKey="eigen_contribution" name="Eigenvector" stackId="score" fill="#8b5cf6" />
                <Bar dataKey="rating_contribution" name="Rating" stackId="score" fill="#f59e0b" />
                <Bar
                  dataKey="popularity_contribution"
                  name="Popularity"
                  stackId="score"
                  fill="#3b82f6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
