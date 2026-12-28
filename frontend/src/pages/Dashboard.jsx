import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ScatterChart,
  Scatter,
  AreaChart,
  Area,
  Cell,
} from 'recharts';
import { Film, Star, Layers, Cpu, Flame, Award, Trophy } from 'lucide-react';
import { fetchDashboard } from '../api/client';
import { LoadingState, ErrorState, StatCard } from '../components/UIStates';
import MoviePosterArt from '../components/MoviePosterArt';

const BAR_COLORS = [
  '#8b5cf6',
  '#7c3aed',
  '#6366f1',
  '#3b82f6',
  '#0ea5e9',
  '#06b6d4',
  '#14b8a6',
  '#a855f7',
];

export default function Dashboard({ onOpenMovie, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    fetchDashboard()
      .then(setData)
      .catch((err) => setError(err?.message || 'Failed to load dashboard data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState message="Loading CineMatrix analytics dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const { kpis, most_popular, highest_rated, top_5_ranked } = data;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Movies"
          value={kpis.total_movies.toLocaleString()}
          subtitle={`Years ${kpis.year_range[0]} – ${kpis.year_range[1]}`}
          icon={Film}
          accent="violet"
        />
        <StatCard
          title="Average Rating"
          value={`${kpis.average_rating} / 10`}
          subtitle={`${kpis.total_votes.toLocaleString()} total TMDB votes`}
          icon={Star}
          accent="amber"
        />
        <StatCard
          title="Total Genres"
          value={kpis.total_genres}
          subtitle="Multi-hot encoded in Feature Matrix"
          icon={Layers}
          accent="blue"
        />
        <StatCard
          title="Dominant Eigenvalue (λ₁)"
          value={kpis.global_dominant_eigenvalue.toLocaleString()}
          subtitle="Full-catalog similarity operator"
          icon={Cpu}
          accent="emerald"
        />
      </div>

      {/* Top 5 Ranked + Popular + Highest Rated */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Top 5 Ranked by CineMatrix */}
        <div className="glass-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-violet-400" />
              <h3 className="font-bold text-slate-900 dark:text-white">Top 5 Ranked Movies</h3>
            </div>
            <button
              onClick={() => onNavigate('ranking')}
              className="text-xs font-semibold text-violet-500 hover:underline dark:text-violet-300"
            >
              Adjust Weights →
            </button>
          </div>
          <div className="space-y-2.5">
            {top_5_ranked.map((m) => (
              <button
                key={m.id}
                onClick={() => onOpenMovie(m.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 text-left transition hover:border-violet-500/40 dark:border-white/5 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 font-mono text-xs font-bold text-white">
                    #{m.rank}
                  </span>
                  <MoviePosterArt
                    title={m.title}
                    releaseYear={m.release_year}
                    genres={m.genres}
                    posterUrl={m.poster_url}
                    compact
                    className="!h-12 !w-8 rounded-md"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {m.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Eigen: {m.eigen_score.toFixed(3)} · ★ {m.vote_average}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-violet-500/15 px-2 py-1 font-mono text-xs font-bold text-violet-600 dark:text-violet-300">
                  {m.final_score.toFixed(3)}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Most Popular Movies */}
        <div className="glass-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-400" />
              <h3 className="font-bold text-slate-900 dark:text-white">Most Popular Movies</h3>
            </div>
            <span className="text-xs text-slate-400">TMDB Popularity</span>
          </div>
          <div className="space-y-2.5">
            {most_popular.map((m) => (
              <button
                key={m.id}
                onClick={() => onOpenMovie(m.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-2 text-left transition hover:border-blue-500/40 dark:border-white/5 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
              >
                <MoviePosterArt
                  title={m.title}
                  releaseYear={m.release_year}
                  genres={m.genres}
                  posterUrl={m.poster_url}
                  compact
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {m.title}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {m.genres.slice(0, 2).join(', ')} · {m.release_year}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[11px] font-medium">
                    <span className="text-orange-500 dark:text-orange-300">
                      Pop: {m.popularity}
                    </span>
                    <span className="text-amber-500 dark:text-amber-300">
                      ★ {m.vote_average}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Highest Rated Movies */}
        <div className="glass-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-400" />
              <h3 className="font-bold text-slate-900 dark:text-white">Highest Rated Movies</h3>
            </div>
            <span className="text-xs text-slate-400">≥ 200 votes</span>
          </div>
          <div className="space-y-2.5">
            {highest_rated.map((m) => (
              <button
                key={m.id}
                onClick={() => onOpenMovie(m.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-2 text-left transition hover:border-amber-500/40 dark:border-white/5 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
              >
                <MoviePosterArt
                  title={m.title}
                  releaseYear={m.release_year}
                  genres={m.genres}
                  posterUrl={m.poster_url}
                  compact
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {m.title}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {m.genres.slice(0, 2).join(', ')} · {m.release_year}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[11px] font-medium">
                    <span className="text-amber-500 dark:text-amber-300">
                      ★ {m.vote_average} ({m.vote_count.toLocaleString()} votes)
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card p-5">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white">Genre Distribution</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Movie count across all 20 TMDB genres in the Feature Matrix
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.genre_distribution.slice(0, 12)}
                margin={{ top: 5, right: 10, left: -10, bottom: 35 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis
                  dataKey="genre"
                  angle={-30}
                  textAnchor="end"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0d1126',
                    border: '1px solid rgba(139,92,246,0.35)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Movies" radius={[6, 6, 0, 0]}>
                  {data.genre_distribution.slice(0, 12).map((_, idx) => (
                    <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white">
              Rating vs. Popularity Relationship
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sample of popular & rated movies showing rating spread vs. popularity spikes
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 15, bottom: 10, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis
                  type="number"
                  dataKey="vote_average"
                  name="Rating"
                  domain={[4, 9]}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  type="number"
                  dataKey="popularity"
                  name="Popularity"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-indigo-500/30 bg-[#0d1126] p-3 text-xs text-white shadow-xl">
                        <div className="font-bold">{item.title}</div>
                        <div className="mt-1 text-slate-300">
                          Rating: ★ {item.vote_average} · Pop: {item.popularity}
                        </div>
                        <div className="text-violet-300">
                          Eigen Score: {item.eigen_score}
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  name="Movies"
                  data={data.rating_popularity_scatter}
                  fill="#3b82f6"
                  fillOpacity={0.78}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card p-5">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white">Rating Distribution</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Frequency histogram of TMDB vote averages (0–10 scale)
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.rating_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0d1126',
                    border: '1px solid rgba(59,130,246,0.35)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Movies" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white">
              Catalog Timeline by Decade
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Release volume across cinema history in TMDB 5000
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.decade_distribution}>
                <defs>
                  <linearGradient id="decadeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="decade" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0d1126',
                    border: '1px solid rgba(59,130,246,0.35)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Movies"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  fill="url(#decadeGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
