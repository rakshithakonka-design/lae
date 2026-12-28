import React, { useEffect, useState } from 'react';
import { BookOpen, Cpu, Database } from 'lucide-react';
import { fetchDatasetInfo } from '../api/client';
import { LoadingState, ErrorState, FormulaBox } from '../components/UIStates';

export default function AboutProject() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');

  const loadInfo = () => {
    setLoading(true);
    setError('');
    fetchDatasetInfo()
      .then(setInfo)
      .catch((err) => setError(err?.message || 'Failed to load dataset metadata.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadInfo();
  }, []);

  if (loading) return <LoadingState message="Loading project details..." />;
  if (error) return <ErrorState message={error} onRetry={loadInfo} />;

  const pre = info?.preprocessing;
  const mat = info?.matrix_dimensions;

  return (
    <div className="space-y-5">
      <div className="glass-card p-6">
        <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-500 dark:text-violet-300">
          B.Tech CSE (AI & ML) · Linear Algebra Essentials (Module 6)
        </span>
        <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
          Matrix-Based Movie Ranking and Recommendation System Using Eigenvalues and Eigenvectors
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          CineMatrix models {mat?.rows_movies || 100} curated TMDB movies in a normalized vector space and uses cosine similarity matrices, symmetric spectral decomposition, and dominant eigenvectors for ranking and content-based recommendations.
        </p>
      </div>

      {/* Clean Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
        {[
          { id: 'overview', label: 'Overview & Scope', icon: BookOpen },
          { id: 'math', label: 'Math & Methodology', icon: Cpu },
          { id: 'dataset', label: 'Dataset & Tech Stack', icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="glass-card p-5 space-y-2.5">
            <h3 className="font-bold text-slate-900 dark:text-white">Objective & Problem</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <strong>Problem:</strong> Raw average ratings treat a 1-vote 10.0 movie higher than classics with thousands of votes and ignore relationships across genres, keywords, and cast.
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <strong>Solution:</strong> Compute eigenvector centrality from a symmetric movie similarity matrix and combine it dynamically with Bayesian ratings and popularity.
            </p>
          </div>

          <div className="glass-card p-5 space-y-2.5">
            <h3 className="font-bold text-slate-900 dark:text-white">Applications & Limitations</h3>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>Explainable content-based recommendations without needing user history.</li>
              <li>No collaborative filtering (TMDB 5000 has no per-user rating logs).</li>
              <li>Posters use dynamic metadata art because the CSV files lack poster image URLs.</li>
            </ul>
          </div>
        </div>
      )}

      {tab === 'math' && (
        <div className="grid gap-4 md:grid-cols-2">
          <FormulaBox
            title="1. Normalized Feature Matrix F"
            formula={`F ∈ ℝ^(${mat?.rows_movies || 4803} × ${mat?.cols_features || 125}),   f̂_i = f_i / ||f_i||₂`}
            explanation="20 multi-hot genres, 100 TF-IDF keywords, and 5 scaled numeric attributes."
          />
          <FormulaBox
            title="2. Cosine Similarity & Relationship Matrix"
            formula="S = F̂ F̂ᵀ = Sᵀ,   R = S  or  R = S − I"
            explanation="Symmetric matrix guaranteeing real eigenvalues and orthogonal eigenvectors."
          />
          <FormulaBox
            title="3. Dominant Eigenpair (Perron-Frobenius)"
            formula="R v₁ = λ₁ v₁   (scipy.linalg.eigh / eigsh)"
            explanation="Assigns each movie a centrality score based on its connections to other central movies."
          />
          <FormulaBox
            title="4. Dynamic Weighted Ranking"
            formula="Score_i = w_e·Eigen_i + w_r·RatingNorm_i + w_p·PopNorm_i"
            explanation="Lets users adjust the balance between eigenvector centrality, rating, and popularity."
          />
        </div>
      )}

      {tab === 'dataset' && pre && mat && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-4 text-xs">
            <div className="glass-card p-4">
              <div className="text-slate-400">Movies Loaded</div>
              <div className="mt-1 font-mono text-xl font-bold">{pre.merged_rows}</div>
            </div>
            <div className="glass-card p-4">
              <div className="text-slate-400">Matrix Features</div>
              <div className="mt-1 font-mono text-xl font-bold">{mat.cols_features}</div>
            </div>
            <div className="glass-card p-4">
              <div className="text-slate-400">Frontend Stack</div>
              <div className="mt-1 font-semibold">React, Tailwind, Recharts, Axios</div>
            </div>
            <div className="glass-card p-4">
              <div className="text-slate-400">Backend Stack</div>
              <div className="mt-1 font-semibold">Flask, NumPy, SciPy, Pandas, SQLite</div>
            </div>
          </div>

          <div className="glass-card p-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <th className="py-2 pr-4">Column(s)</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2">Usage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {info.columns.map((c) => (
                  <tr key={c.name}>
                    <td className="py-2 pr-4 font-mono font-semibold text-violet-400">{c.name}</td>
                    <td className="py-2 pr-4 font-mono text-slate-400">{c.source}</td>
                    <td className="py-2">{c.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
