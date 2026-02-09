import React, { useMemo, useState } from 'react';
import { Copy, Search } from 'lucide-react';
import type { LogEntry } from '../types';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';

const levelVariant: Record<LogEntry['level'], 'info' | 'warning' | 'error'> = {
  info: 'info',
  warn: 'warning',
  error: 'error',
};

const levelLabel: Record<LogEntry['level'], string> = {
  info: 'INFO',
  warn: 'WARN',
  error: 'ERROR',
};

const formatTs = (ts: string) => {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Maceio',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(ts));
  } catch {
    return ts;
  }
};

const LogViewer: React.FC<{ logs?: LogEntry[] }> = ({ logs }) => {
  const [q, setQ] = useState('');
  const [levels, setLevels] = useState<Record<LogEntry['level'], boolean>>({ info: true, warn: true, error: true });

  const items = useMemo(() => {
    const list = logs || [];
    const query = q.trim().toLowerCase();
    return list.filter((l) => {
      if (!levels[l.level]) return false;
      if (!query) return true;
      const meta = l.meta ? JSON.stringify(l.meta) : '';
      return `${l.message} ${meta}`.toLowerCase().includes(query);
    });
  }, [logs, q, levels]);

  const copy = async () => {
    const text = items
      .map((l) => `[${formatTs(l.ts)}] ${l.level.toUpperCase()} ${l.message}${l.meta ? ` ${JSON.stringify(l.meta)}` : ''}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-950/40">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Logs
          <span className="text-slate-400">({items.length})</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar"
              className="h-9 w-56 pl-8 pr-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 border border-slate-300 dark:border-slate-800 rounded-[4px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={copy} title="Copiar logs">
            <Copy className="h-4 w-4" /> Copiar
          </Button>
        </div>
      </div>

      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
        {(['info', 'warn', 'error'] as const).map((lvl) => (
          <label key={lvl} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={levels[lvl]}
              onChange={(e) => setLevels((prev) => ({ ...prev, [lvl]: e.target.checked }))}
              className="h-4 w-4 accent-blue-600"
            />
            <Badge variant={levelVariant[lvl]}>{levelLabel[lvl]}</Badge>
          </label>
        ))}
      </div>

      <div className="max-h-[420px] overflow-auto font-mono text-[12px] leading-relaxed">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">Sem logs para exibir.</div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {items.map((l, idx) => (
              <div key={`${l.ts}_${idx}`} className="px-4 py-2 flex gap-3">
                <div className="shrink-0 w-[190px] text-slate-500 dark:text-slate-400">{formatTs(l.ts)}</div>
                <div className="shrink-0 w-[70px]">
                  <Badge variant={levelVariant[l.level]} className="font-sans">
                    {levelLabel[l.level]}
                  </Badge>
                </div>
                <div className="min-w-0 text-slate-800 dark:text-slate-100">
                  <div className="break-words">{l.message}</div>
                  {l.meta ? <pre className="mt-1 text-slate-500 dark:text-slate-400 whitespace-pre-wrap">{JSON.stringify(l.meta)}</pre> : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LogViewer;

