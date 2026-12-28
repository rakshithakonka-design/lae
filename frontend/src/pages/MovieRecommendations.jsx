import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Sparkles, RotateCcw, Star } from 'lucide-react';
import { fetchRecommendations } from '../api/client';
import { LoadingState, ErrorState } from '../components/UIStates';
import MoviePicker from '../components/MoviePicker';
import MoviePosterArt from '../components/MoviePosterArt';

const DEFAULT_MOVIE = { id: 27205, title: 'Inception' };

export default function MovieRecommendations({ initialMovie, onOpenMovie }) {
  const [selectedMovie, setSelectedMovie] = useState(initialMovie || DEFAULT_MOVIE);
  const [topN, setTopN] = useState(5);
  const [showChart, setShowChart] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runRecommend = (movieId = selectedMovie?.id, count = topN) => {
    if (!movieId) return;
    setLoading(true);
    setError('');
    fetchRecommendations(movieId, count)
      .then(setData)
      .catch((err) => setError(err?.response?.data?.error || 'Failed to generate recommendations.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (initialMovie?.id) {
      setSelectedMovie(initialMovie);
      runRecommend(initialMovie.id, topN);
    } else {
      runRecommend(DEFAULT_MOVIE.id, 5);
    }
  }, [initialMovie?.id]);

  const handleReset = () => {
    setSelectedMovie(DEFAULT_MOVIE);
    setTopN(5);
    runRecommend(DEFAULT_MOVIE.id, 5);
  };

  return (
    <div className="space-y-5">
      {/* Sleek Single-Row Search & Controls */}
      <div className="glass-card relative z-30 p-4">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="flex-1">
            <MoviePicker
              selectedMovie={selectedMovie}
              onSelectSingle={(m) => {
                setSelectedMovie(m);
                runRecommend(m.id, topN);
              }}
              placeholder={`Selected: ${selectedMovie?.title || 'Search a movie...'}`}
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={topN}
              onChange={(e) => {
                const nextN = Number(e.target.value);
                setTopN(nextN);
                if (selectedMovie?.id) runRecommend(selectedMovie.id, nextN);
              }}
              className="input-field w-28"
            >
              <option value={5}>Top 5</option>
              <option value={8}>Top 8</option>
              <option value={10}>Top 10</option>
            </select>

            <button onClick={() => runRecommend(selectedMovie?.id, topN)} className="btn-primary">
              <Sparkles className="h-4 w-4" /> Recommend
            </button>
            <button onClick={handleReset} className="btn-secondary px-3" title="Reset">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {loading && <LoadingState message="Finding similar movies..." />}
      {error && <ErrorState message={error} onRetry={() => runRecommend()} />}

      {!loading && !error && data && (
        <>
          {/* Compact Source Movie Banner */}
          <div className="glass-card flex flex-col gap-4 border-violet-500/30 p-4 sm:flex-row sm:items-center">
            <MoviePosterArt
              title={data.source_movie.title}
              releaseYear={data.source_movie.release_year}
              genres={data.source_movie.genres}
              posterUrl={data.source_movie.poster_url}
              compact
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-500 dark:text-violet-300">
                  Selected Movie
                </span>
                <span className="text-xs text-amber-400 font-semibold">
                  ★ {data.source_movie.vote_average}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {data.source_movie.title} ({data.source_movie.release_year})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {data.source_movie.genres.join(', ')}
                {data.source_movie.director ? ` · Dir. ${data.source_movie.director}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowChart((v) => !v)}
              className="btn-secondary shrink-0 text-xs"
            >
              {showChart ? 'Hide Match Chart' : 'Show Match Chart'}
            </button>
          </div>

          {showChart && (
            <div className="glass-card p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Cosine Similarity Match (%)
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.recommendations} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis
                      type="category"
                      dataKey="title"
                      width={140}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0d1126',
                        border: '1px solid rgba(139,92,246,0.35)',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="similarity_pct" name="Similarity (%)" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Clean Recommendation Cards */}
          <div className="space-y-3">
            {data.recommendations.map((rec) => (
              <div
                key={rec.id}
                onClick={() => onOpenMovie(rec.id)}
                className="glass-card flex cursor-pointer items-start gap-4 p-4 hover:border-violet-500/40"
              >
                <MoviePosterArt
                  title={rec.title}
                  releaseYear={rec.release_year}
                  genres={rec.genres}
                  posterUrl={rec.poster_url}
                  compact
                />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-bold text-violet-400">
                        #{rec.rank}
                      </span>
                      <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {rec.title} ({rec.release_year || '—'})
                      </h3>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400" /> {rec.vote_average}
                      </span>
                      <span className="rounded-lg bg-blue-500/15 px-2.5 py-1 font-mono text-xs font-bold text-blue-400">
                        {rec.similarity_pct}% Match
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {rec.genres.join(' · ')}
                  </p>

                  <p className="text-xs text-emerald-600 dark:text-emerald-300">
                    <strong>Why:</strong> {rec.explanation.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
