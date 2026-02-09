import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../apiClient';
import { useAppShell } from '../context/AppShellContext';
import { useDebounce } from '../hooks/useDebounce';
import { Button } from './ui/Button';
import CreateJobModal from './CreateJobModal';
import { Moon, Plus, Search, Sun, Film, Radio, Cpu, HardDrive } from 'lucide-react';

const ranges = [
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: '90d', label: '90 dias' },
] as const;

const Topbar: React.FC = () => {
  const navigate = useNavigate();
  const { range, setRange, theme, toggleTheme } = useAppShell();

  const [createOpen, setCreateOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const debounced = useDebounce(search, 250);
  const q = debounced.trim();
  const showResults = q.length >= 2;

  const blurTimer = useRef<number | null>(null);

  const { data: sources } = useQuery({
    queryKey: ['search', 'sources', q],
    queryFn: () => api.sources.list({ page: 1, page_size: 5, q }),
    enabled: showResults,
  });

  const { data: clips } = useQuery({
    queryKey: ['search', 'clips', q],
    queryFn: () => api.clips.list({ page: 1, page_size: 5, q }),
    enabled: showResults,
  });

  const { data: jobs } = useQuery({
    queryKey: ['search', 'jobs'],
    queryFn: () => api.jobs.list({ page: 1, page_size: 25, sort: 'created_at:desc' }),
    enabled: showResults,
  });

  const { data: ingests } = useQuery({
    queryKey: ['search', 'ingests'],
    queryFn: () => api.ingests.list({ page: 1, page_size: 25, sort: 'created_at:desc' }),
    enabled: showResults,
  });

  const results = useMemo(() => {
    const qq = q.toLowerCase();
    return {
      sources: sources?.data || [],
      clips: clips?.data || [],
      jobs: (jobs?.data || []).filter((j) => `${j.id} ${j.type} ${j.status}`.toLowerCase().includes(qq)).slice(0, 5),
      ingests: (ingests?.data || []).filter((i) => `${i.id} ${i.source_id} ${i.status}`.toLowerCase().includes(qq)).slice(0, 5),
    };
  }, [sources, clips, jobs, ingests, q]);

  return (
    <header className="h-14 bg-[#0f1729]/90 backdrop-blur-xl border-b border-slate-800/60 flex items-center justify-between px-6 sticky top-0 z-40 ml-64">
      <div className="flex items-center gap-4 min-w-0">
        <div className="relative w-[420px] max-w-[50vw]">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-500" />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => {
              if (blurTimer.current) window.clearTimeout(blurTimer.current);
              setSearchOpen(true);
            }}
            onBlur={() => {
              blurTimer.current = window.setTimeout(() => setSearchOpen(false), 150);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearch('');
                setSearchOpen(false);
              }
              if (e.key === 'Enter') {
                navigate(`/clips?q=${encodeURIComponent(search.trim())}`);
                setSearchOpen(false);
              }
            }}
            className="block w-full h-10 pl-10 pr-3 border border-slate-700/50 rounded-lg leading-5 bg-slate-800/50 placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:border-blue-500 text-sm text-white"
            placeholder="Buscar fontes, clips ou jobs..."
            aria-label="Busca global"
          />

          {searchOpen && showResults ? (
            <div className="absolute top-[44px] left-0 right-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-[6px] shadow-xl overflow-hidden">
              <div className="p-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
                Resultados
              </div>

              <div className="max-h-[360px] overflow-auto">
                <div className="p-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-2">
                    <Film className="h-3.5 w-3.5" /> Clips
                  </div>
                  {results.clips.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-2">Sem resultados.</div>
                  ) : (
                    <div className="space-y-1">
                      {results.clips.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            navigate(`/clips/${c.id}`);
                            setSearchOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-2 py-2 rounded-[4px] hover:bg-slate-100 dark:hover:bg-white/10 text-left"
                        >
                          <div className="h-9 w-14 bg-slate-200 dark:bg-slate-800 rounded-[4px] overflow-hidden shrink-0">
                            {c.thumb_url ? <img src={c.thumb_url} alt="" className="h-full w-full object-cover" /> : null}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-50 truncate">
                              {c.title || 'Clip'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              score {(c.score * 100).toFixed(0)} | {Math.round(c.duration_sec)}s | {c.status}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-2">
                    <Cpu className="h-3.5 w-3.5" /> Jobs
                  </div>
                  {results.jobs.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-2">Sem resultados.</div>
                  ) : (
                    <div className="space-y-1">
                      {results.jobs.map((j) => (
                        <button
                          key={j.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            navigate(`/jobs/${j.id}`);
                            setSearchOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-3 px-2 py-2 rounded-[4px] hover:bg-slate-100 dark:hover:bg-white/10 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-50 truncate">{j.type}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">{j.id}</div>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{j.status}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-2">
                    <HardDrive className="h-3.5 w-3.5" /> Ingests
                  </div>
                  {results.ingests.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-2">Sem resultados.</div>
                  ) : (
                    <div className="space-y-1">
                      {results.ingests.map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            navigate(`/ingests/${i.id}`);
                            setSearchOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-3 px-2 py-2 rounded-[4px] hover:bg-slate-100 dark:hover:bg-white/10 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-50 truncate">{i.status}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">{i.id}</div>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{i.source_id}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-2">
                    <Radio className="h-3.5 w-3.5" /> Fontes
                  </div>
                  {results.sources.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 px-2 py-2">Sem resultados.</div>
                  ) : (
                    <div className="space-y-1">
                      {results.sources.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            navigate(`/sources?q=${encodeURIComponent(q)}`);
                            setSearchOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-3 px-2 py-2 rounded-[4px] hover:bg-slate-100 dark:hover:bg-white/10 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-50 truncate">{s.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{s.platform} | {s.platform_id}</div>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.active ? 'ativo' : 'inativo'}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
                <button
                  type="button"
                  className="text-xs text-slate-600 dark:text-slate-300 hover:underline"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    navigate(`/clips?q=${encodeURIComponent(q)}`);
                    setSearchOpen(false);
                  }}
                >
                  Ver todos resultados para "{q}"
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-1">
          {ranges.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`h-8 px-3 rounded-[4px] text-xs font-semibold transition-colors ${
                range === r.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 border border-slate-200 dark:border-slate-800'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
              }`}
              aria-pressed={range === r.id}
            >
              {r.label}
            </button>
          ))}
        </div>

      </div>

      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Criar Job
        </Button>

        <button
          type="button"
          className="h-9 w-9 inline-flex items-center justify-center rounded-[4px] border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <CreateJobModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </header>
  );
};

export default Topbar;
