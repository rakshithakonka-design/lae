import React, { useEffect, useRef, useState } from 'react';
import { Search, Plus, X, Check } from 'lucide-react';
import { fetchMovieOptions } from '../api/client';

export default function MoviePicker({
  multi = false,
  selectedIds = [],
  selectedMovie = null,
  onSelectSingle,
  onToggleMulti,
  maxSelect = 6,
  placeholder = 'Search movie title (e.g. Inception, Avatar, Interstellar)...',
}) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setLoading(true);
      fetchMovieOptions(query, 18)
        .then((res) => setOptions(res.options || []))
        .catch(() => setOptions([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            } else if (e.key === 'Enter' && options.length > 0) {
              e.preventDefault();
              const first = options[0];
              if (multi) {
                onToggleMulti(first);
              } else {
                onSelectSingle(first);
                setOpen(false);
                setQuery('');
              }
            }
          }}
          placeholder={placeholder}
          className="input-field pl-10 pr-9"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-2 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl ring-1 ring-violet-500/20 dark:border-indigo-500/40 dark:bg-[#0d1126]">
          {loading ? (
            <div className="p-3 text-center text-xs text-slate-400">Searching movies...</div>
          ) : options.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">No matching movies found.</div>
          ) : (
            <div className="space-y-0.5">
              {options.map((m) => {
                const isSelected = multi
                  ? selectedIds.includes(m.id)
                  : selectedMovie?.id === m.id;
                const disabledAdd = multi && !isSelected && selectedIds.length >= maxSelect;

                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={disabledAdd}
                    onClick={() => {
                      if (multi) {
                        onToggleMulti(m);
                      } else {
                        onSelectSingle(m);
                        setOpen(false);
                        setQuery('');
                      }
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? 'bg-violet-500/15 font-semibold text-violet-700 dark:text-violet-200'
                        : 'hover:bg-slate-100 dark:hover:bg-white/5'
                    } ${disabledAdd ? 'cursor-not-allowed opacity-45' : ''}`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">
                        {m.title}{' '}
                        <span className="font-normal text-slate-400">
                          ({m.release_year || '—'})
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        ★ {m.vote_average} · {m.genres.slice(0, 3).join(', ')}
                      </div>
                    </div>
                    {isSelected ? (
                      <Check className="h-4 w-4 shrink-0 text-violet-500" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
