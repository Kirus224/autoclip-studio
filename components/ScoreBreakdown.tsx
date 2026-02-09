import React from 'react';
import type { ScoreBreakdown } from '../types';

const fmt = (n: number) => {
  if (Number.isNaN(n)) return '-';
  if (!Number.isFinite(n)) return '-';
  return n.toFixed(2);
};

const ScoreBreakdownView: React.FC<{ breakdown?: ScoreBreakdown }> = ({ breakdown }) => {
  const factors = breakdown?.factors || [];

  if (factors.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-6 text-sm text-slate-500 dark:text-slate-400">
        Sem score breakdown.
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">Score Breakdown</div>
      </div>
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {factors.map((f) => (
          <div key={f.key} className="px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-50 truncate">{f.key}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  peso {fmt(f.weight)} | valor {fmt(f.value)} | contrib {fmt(f.contribution)}
                </div>
              </div>
              <div className="shrink-0 text-xs font-semibold text-slate-700 dark:text-slate-200">{fmt(f.contribution)}</div>
            </div>
            <div className="mt-2 h-2 w-full rounded-[4px] bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600"
                style={{ width: `${Math.max(0, Math.min(100, Math.abs(f.contribution) * 100))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ScoreBreakdownView;

