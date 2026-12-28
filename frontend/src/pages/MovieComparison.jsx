import React, { useEffect, useState } from 'react';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { GitCompare, RotateCcw, X } from 'lucide-react';
import { fetchComparison } from '../api/client';
import { LoadingState, ErrorState } from '../components/UIStates';
import MoviePicker from '../components/MoviePicker';
import MoviePosterArt from '../components/MoviePosterArt';

const DEFAULT_COMPARE = [
  { id: 27205, title: 'Inception' },
  { id: 157336, title: 'Interstellar' },
  { id: 155, title: 'The Dark Knight' },
];

const SERIES_COLORS = ['#8b5cf6', '#3b82f6', '#06b6d4', '#f59e0b', '#ec4899', '#10b981'];

function WrappedXAxisTick({ x, y, payload }) {
  const text = String(payload?.value || '');
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if (current && `${current} ${word}`.length > 15) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);

  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={12} textAnchor="middle" fill="#94a3b8" fontSize={11}>
        {lines.map((line, i) => (
          <tspan key={i} x={0} dy={i === 0 ? 12 : 13}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

export default function MovieComparison({ onOpenMovie }) {
  const [selected, setSelected] = useState(DEFAULT_COMPARE);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runCompare = (moviesList = selected) => {
    if (!moviesList || moviesList.length < 2) {
      setError('Select at least 2 movies to compare.');
      return;
    }
    setLoading(true);
    setError('');
    fetchComparison(moviesList.map((m) => m.id))
      .then(setData)
      .catch((err) => setError(err?.response?.data?.error || 'Comparison failed.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runCompare(DEFAULT_COMPARE);
  }, []);

  const toggleMovie = (movie) => {
    setSelected((prev) => {
      const exists = prev.some((m) => m.id === movie.id);
      if (exists) return prev.filter((m) => m.id !== movie.id);
      if (prev.length >= 6) return prev;
      return [...prev, { id: movie.id, title: movie.title }];
    });
  };

  const handleReset = () => {
    setSelected(DEFAULT_COMPARE);
    runCompare(DEFAULT_COMPARE);
  };

  const moviesWithLabels = React.useMemo(() => {
    if (!data?.movies?.length) return [];
    return data.movies.map((m) => ({
      ...m,
      chartKey: `m_${m.id}`,
      displayTitle: `${m.title}${m.release_year ? ` (${m.release_year})` : ''}`,
    }));
  }, [data]);

  const radarData = React.useMemo(() => {
    if (!moviesWithLabels.length) return [];
    const axes = ['Rating', 'Popularity', 'Eigenvector', 'Runtime', 'Box Office', 'Budget'];
    return axes.map((axis) => {
      const row = { metric: axis };
      moviesWithLabels.forEach((m) => {
        row[m.chartKey] = m.radar?.[axis] ?? 0;
      });
      return row;
    });
  }, [moviesWithLabels]);

  return (
    <div className="space-y-5">
      {/* Compact Selector Card */}
      <div className="glass-card relative z-30 p-4 space-y-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="flex-1">
            <MoviePicker
              multi
              selectedIds={selected.map((m) => m.id)}
              onToggleMulti={toggleMovie}
              maxSelect={6}
              placeholder="Add movies to compare (2–6)..."
            />
          </div>
          <div className="flex gap-2">
            <button
              disabled={selected.length < 2}
              onClick={() => runCompare(selected)}
              className="btn-primary"
            >
              <GitCompare className="h-4 w-4" /> Compare ({selected.length})
            </button>
            <button onClick={handleReset} className="btn-secondary px-3" title="Reset">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selected.map((m, idx) => (
            <span
              key={m.id}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800 dark:border-white/15 dark:bg-white/5 dark:text-white"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
              />
              {m.title}
              <button onClick={() => toggleMovie(m)} className="text-slate-400 hover:text-red-400">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          {selected.length < 2 && (
            <span className="text-xs text-amber-400">Add at least one more movie.</span>
          )}
        </div>
      </div>

      {loading && <LoadingState message="Comparing movies..." />}
      {error && <ErrorState message={error} onRetry={() => runCompare(selected)} />}

      {!loading && !error && data && (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="glass-card p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Radar Profile (0–100)
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="rgba(148,163,184,0.25)" />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0d1126',
                        border: '1px solid rgba(139,92,246,0.35)',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    {moviesWithLabels.map((m, idx) => (
                      <Radar
                        key={m.id}
                        name={m.displayTitle}
                        dataKey={m.chartKey}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        fill={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        fillOpacity={0.2}
                      />
                    ))}
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Score Comparison (0–1)
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moviesWithLabels} margin={{ top: 5, right: 10, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis
                      dataKey="displayTitle"
                      interval={0}
                      height={54}
                      tick={<WrappedXAxisTick />}
                    />
                    <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0d1126',
                        border: '1px solid rgba(59,130,246,0.35)',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="eigen_score" name="Eigen Score" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="rating_norm" name="Rating" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="popularity_norm" name="Popularity" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="default_score" name="Final Score" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="glass-card p-5 overflow-x-auto">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Side-by-Side Details
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <th className="py-2 pr-4">Metric</th>
                  {data.movies.map((m) => (
                    <th key={m.id} className="min-w-[170px] whitespace-normal break-words py-2 pr-4 font-bold text-slate-900 dark:text-white">
                      <button onClick={() => onOpenMovie(m.id)} className="flex items-center gap-2.5 hover:text-violet-400 hover:underline text-left">
                        <MoviePosterArt
                          title={m.title}
                          releaseYear={m.release_year}
                          genres={m.genres}
                          posterUrl={m.poster_url}
                          compact
                          className="!h-12 !w-8 rounded-md"
                        />
                        <span>{m.title} ({m.release_year})</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Global Rank</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4 font-mono font-bold text-violet-400">#{m.default_rank}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Rating</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4 font-mono text-amber-400">★ {m.vote_average}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Popularity</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4 font-mono">{m.popularity}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Eigen Score</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4 font-mono text-violet-400">{m.eigen_score.toFixed(4)}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Final Score</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4 font-mono font-bold text-emerald-400">{m.default_score.toFixed(4)}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Genres</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4">{m.genres.join(', ')}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Director</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4">{m.director || 'N/A'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Runtime</td>
                  {data.movies.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4">{m.runtime} min</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
