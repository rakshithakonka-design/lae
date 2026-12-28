import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center gap-3 p-12 text-center">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-violet-500 border-t-transparent" />
      <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center gap-3 border-red-500/30 p-8 text-center">
      <AlertCircle className="h-7 w-7 text-red-400" />
      <p className="text-sm text-red-400">
        {message || 'Unable to connect to the backend server.'}
      </p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      )}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'violet' }) {
  const accents = {
    violet: 'bg-violet-500/15 text-violet-500 dark:text-violet-300',
    blue: 'bg-blue-500/15 text-blue-500 dark:text-blue-300',
    amber: 'bg-amber-500/15 text-amber-500 dark:text-amber-300',
    emerald: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300',
  };

  return (
    <div className="glass-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={`rounded-xl p-2.5 ${accents[accent] || accents.violet}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function FormulaBox({ title, formula, explanation }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-indigo-500/20 dark:bg-white/[0.03]">
      <div className="text-xs font-semibold text-violet-600 dark:text-violet-300">{title}</div>
      <div className="mt-1 overflow-x-auto font-mono text-xs font-semibold text-slate-900 dark:text-white">
        {formula}
      </div>
      {explanation && (
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {explanation}
        </p>
      )}
    </div>
  );
}
