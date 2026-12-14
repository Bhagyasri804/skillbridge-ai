import React from 'react';
import { Sparkles, AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingState({ message = 'Loading live workspace data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="p-12 rounded-3xl bg-slate-900/60 border border-slate-800/80 flex flex-col items-center justify-center text-center space-y-4"
    >
      <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 animate-pulse" aria-hidden="true">
        <Sparkles className="w-6 h-6 animate-spin" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-white">{message}</p>
        <p className="text-xs text-slate-400">Querying SQLite database records...</p>
      </div>
    </div>
  );
}

export function ErrorState({ message = 'Unable to load data.', onRetry = null }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="p-10 rounded-3xl bg-red-950/20 border border-red-500/30 flex flex-col items-center justify-center text-center space-y-4"
    >
      <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400" aria-hidden="true">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-bold text-white">Something went wrong</h3>
        <p className="text-xs text-red-200/80 leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          aria-label="Retry loading data"
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 text-white border border-slate-700 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No data available yet',
  description = 'Data will appear here automatically once users record activity.',
  action = null
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="p-10 rounded-3xl bg-slate-900/50 border border-slate-800/80 flex flex-col items-center justify-center text-center space-y-3"
    >
      <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400" aria-hidden="true">
        <Icon className="w-6 h-6" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-bold text-slate-200">{title}</h3>
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
