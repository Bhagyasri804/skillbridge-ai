import React from 'react';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from './StateViews';

const BAR_COLORS = [
  'from-purple-500 to-indigo-500',
  'from-indigo-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-purple-500'
];

export default function BarChartCard({
  title,
  subtitle,
  items = [], // [{ label, value, hint }]
  emptyTitle = 'No analytics recorded yet',
  emptyDescription = 'Real database metrics will populate this chart as users engage with the platform.',
  valueSuffix = ''
}) {
  const maxValue = items.reduce((max, item) => Math.max(max, Number(item.value) || 0), 0);

  return (
    <div className="p-6 rounded-3xl bg-slate-900/75 border border-slate-800/80 backdrop-blur-md space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-purple-400 shrink-0" />
            <span>{title}</span>
          </h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {items.length > 0 && (
          <span className="text-[11px] font-mono text-slate-400 bg-slate-950/70 px-2.5 py-1 rounded-lg border border-slate-800">
            {items.length} items
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="space-y-3.5">
          {items.map((item, idx) => {
            const numericVal = Number(item.value) || 0;
            const widthPct = maxValue > 0 ? Math.max(4, Math.round((numericVal / maxValue) * 100)) : 0;
            const gradient = BAR_COLORS[idx % BAR_COLORS.length];

            return (
              <div key={`${item.label}-${idx}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-3">
                  <span className="font-medium text-slate-200 truncate">{item.label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.hint && <span className="text-[11px] text-slate-500">{item.hint}</span>}
                    <span className="font-mono font-bold text-purple-300">
                      {numericVal}{valueSuffix}
                    </span>
                  </div>
                </div>
                <div className="w-full h-2.5 bg-slate-950/80 rounded-full overflow-hidden border border-slate-800/80">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-all duration-500`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
