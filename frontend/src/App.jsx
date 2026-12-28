import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Film,
  Grid3X3,
  Cpu,
  Trophy,
  Sparkles,
  GitCompare,
  BookOpen,
  Sun,
  Moon,
  Menu,
  X,
  Clapperboard,
} from 'lucide-react';
import Dashboard from './pages/Dashboard';
import MovieExplorer from './pages/MovieExplorer';
import MatrixAnalysis from './pages/MatrixAnalysis';
import EigenvalueAnalysis from './pages/EigenvalueAnalysis';
import MovieRanking from './pages/MovieRanking';
import MovieRecommendations from './pages/MovieRecommendations';
import MovieComparison from './pages/MovieComparison';
import AboutProject from './pages/AboutProject';
import MovieDetailModal from './components/MovieDetailModal';

const NAV_GROUPS = [
  {
    group: 'Explore',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, subtitle: 'Dataset overview & charts' },
      { id: 'explorer', label: 'Movie Explorer', icon: Film, subtitle: 'Browse & filter curated movies' },
    ],
  },
  {
    group: 'Linear Algebra',
    items: [
      { id: 'matrix', label: 'Matrix Analysis', icon: Grid3X3, subtitle: 'Feature & cosine similarity matrices' },
      { id: 'eigen', label: 'Eigenvalue Analysis', icon: Cpu, subtitle: 'Eigenvalues & dominant eigenvector' },
      { id: 'ranking', label: 'Movie Ranking', icon: Trophy, subtitle: 'Weighted score calculator' },
    ],
  },
  {
    group: 'Insights',
    items: [
      { id: 'recommendations', label: 'Recommendations', icon: Sparkles, subtitle: 'Find similar movies' },
      { id: 'comparison', label: 'Movie Comparison', icon: GitCompare, subtitle: 'Compare movies side by side' },
      { id: 'about', label: 'About Project', icon: BookOpen, subtitle: 'Methodology & dataset info' },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modalMovieId, setModalMovieId] = useState(null);
  const [recommendTarget, setRecommendTarget] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const currentNav = ALL_NAV.find((n) => n.id === activePage) || ALL_NAV[0];

  const handleRecommendMovie = (movie) => {
    setRecommendTarget({ id: movie.id, title: movie.title });
    setActivePage('recommendations');
    setMobileOpen(false);
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard onOpenMovie={setModalMovieId} onNavigate={setActivePage} />;
      case 'explorer':
        return (
          <MovieExplorer
            onOpenMovie={setModalMovieId}
            onRecommendMovie={handleRecommendMovie}
          />
        );
      case 'matrix':
        return <MatrixAnalysis />;
      case 'eigen':
        return <EigenvalueAnalysis />;
      case 'ranking':
        return <MovieRanking onOpenMovie={setModalMovieId} />;
      case 'recommendations':
        return (
          <MovieRecommendations
            initialMovie={recommendTarget}
            onOpenMovie={setModalMovieId}
          />
        );
      case 'comparison':
        return <MovieComparison onOpenMovie={setModalMovieId} />;
      case 'about':
        return <AboutProject />;
      default:
        return <Dashboard onOpenMovie={setModalMovieId} onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-[#060814] dark:text-slate-100">
      <div className="flex min-h-screen">
        {mobileOpen && (
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          />
        )}

        {/* Clean Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white p-4 transition-transform duration-200 dark:border-white/10 dark:bg-[#090d1f] lg:static lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-6 flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 text-white">
                <Clapperboard className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  CineMatrix
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Movie Eigen Analytics
                </p>
              </div>
            </div>
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto">
            {NAV_GROUPS.map((section) => (
              <div key={section.group}>
                <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {section.group}
                </div>
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActivePage(item.id);
                          setMobileOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                          isActive
                            ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-white/10">
            <button
              onClick={() => setDarkMode((d) => !d)}
              className="btn-secondary w-full justify-between px-3 py-2 text-xs"
            >
              <span>{darkMode ? 'Dark Mode' : 'Light Mode'}</span>
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-violet-600" />
              )}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-5 py-3.5 backdrop-blur-md dark:border-white/10 dark:bg-[#060814]/85 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 dark:border-white/10 dark:text-slate-300 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {currentNav.label}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-5 lg:p-8">
            {renderPage()}
          </main>
        </div>
      </div>

      <MovieDetailModal
        movieId={modalMovieId}
        onClose={() => setModalMovieId(null)}
        onRecommend={handleRecommendMovie}
      />
    </div>
  );
}
