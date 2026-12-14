import React from 'react';
import ProgressBar from '../ProgressBar';

const COLOR_STYLES = {
  purple: {
    border: 'border-purple-500/20',
    iconBg: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
    valueText: 'text-purple-400'
  },
  indigo: {
    border: 'border-indigo-500/20',
    iconBg: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
    valueText: 'text-indigo-400'
  },
  emerald: {
    border: 'border-emerald-500/20',
    iconBg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    valueText: 'text-emerald-400'
  },
  cyan: {
    border: 'border-cyan-500/20',
    iconBg: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
    valueText: 'text-cyan-400'
  },
  amber: {
    border: 'border-amber-500/20',
    iconBg: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    valueText: 'text-amber-400'
  },
  rose: {
    border: 'border-rose-500/20',
    iconBg: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
    valueText: 'text-rose-400'
  }
};

export default function StatCard({
  title,
  subtitle,
  value,
  icon: Icon,
  color = 'purple',
  progress = null,
  footerLeft = null,
  footerRight = null
}) {
  const styles = COLOR_STYLES[color] || COLOR_STYLES.purple;

  return (
    <div
      className={`p-5 sm:p-6 rounded-3xl bg-slate-900/70 border ${styles.border} backdrop-blur-md flex flex-col justify-between space-y-4`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${styles.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        <span className={`text-2xl sm:text-3xl font-extrabold font-mono shrink-0 ${styles.valueText}`}>
          {value}
        </span>
      </div>

      {progress !== null && (
        <ProgressBar
          value={progress}
          size="sm"
          colorScheme={color === 'indigo' || color === 'rose' ? 'purple' : color}
        />
      )}

      {(footerLeft || footerRight) && (
        <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/80 gap-2">
          <span className="truncate">{footerLeft}</span>
          <span className="font-semibold text-slate-200 shrink-0">{footerRight}</span>
        </div>
      )}
    </div>
  );
}
