import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../apiClient';
import type { PipelineSettings } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import EmptyState from '../components/ui/EmptyState';
import { useToast } from '../context/ToastContext';
import { Settings as SettingsIcon, Trash2, Sliders, Captions, Zap, Clock, Save } from 'lucide-react';

const captionStyleOptions = [
  { value: 'word_highlight', label: 'Word Highlight' },
  { value: 'karaoke', label: 'Karaoke' },
  { value: 'subtitle', label: 'Subtitle classico' },
  { value: 'none', label: 'Sem legenda' },
];

const platformCheckboxes: { value: 'youtube_shorts' | 'tiktok'; label: string }[] = [
  { value: 'youtube_shorts', label: 'YouTube Shorts' },
  { value: 'tiktok', label: 'TikTok' },
];

const Settings: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const { data: remote, isLoading, isError, error } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.settings.get(),
  });

  const [draft, setDraft] = useState<PipelineSettings | null>(null);

  useEffect(() => {
    if (remote && !draft) setDraft({ ...remote });
  }, [remote]);

  const saveMutation = useMutation({
    mutationFn: (s: Partial<PipelineSettings>) => api.settings.update(s),
    onSuccess: (saved) => {
      setDraft({ ...saved });
      qc.invalidateQueries({ queryKey: ['settings'] });
      pushToast({ kind: 'success', title: 'Configuracoes salvas' });
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao salvar', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  const save = () => { if (draft) saveMutation.mutate(draft); };

  const set = <K extends keyof PipelineSettings>(key: K, val: PipelineSettings[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: val } : prev));

  const togglePlatform = (p: 'youtube_shorts' | 'tiktok') => {
    if (!draft) return;
    const current = draft.publish_platforms || [];
    const next = current.includes(p) ? current.filter((x) => x !== p) : [...current, p];
    set('publish_platforms', next);
  };

  const [hoursInput, setHoursInput] = useState('');
  useEffect(() => {
    if (draft) setHoursInput((draft.optimal_hours || []).join(', '));
  }, [draft?.optimal_hours?.join(',')]);

  const resetLocalCache = () => {
    if (!confirm('Resetar cache local do frontend?')) return;
    try { localStorage.clear(); } catch { /* ignore */ }
    qc.clear();
    pushToast({ kind: 'success', title: 'Cache local limpo' });
  };

  if (isLoading) return <div className="h-[50vh] flex items-center justify-center text-slate-500 dark:text-slate-400">Carregando configuracoes...</div>;
  if (isError) return <EmptyState title="Falha ao carregar" description={getApiError(error)?.message || 'Erro.'} icon={SettingsIcon} />;
  if (!draft) return null;

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">Configuracoes</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Pipeline settings (servidor). Alteracoes sao persistidas no backend.</p>
        </div>
        <Button onClick={save} disabled={saveMutation.isPending}>
          <Save className="h-4 w-4" /> {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
        </Button>
      </div>

      {/* Pipeline Auto */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">Pipeline Automatico</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center gap-3">
            <input id="auto_pipe" type="checkbox" checked={draft.auto_pipeline_enabled} onChange={(e) => set('auto_pipeline_enabled', e.target.checked)} className="h-4 w-4 accent-blue-600" />
            <label htmlFor="auto_pipe" className="text-sm text-slate-700 dark:text-slate-200">Pipeline automatico ativo</label>
          </div>
          <div className="flex items-center gap-3">
            <input id="auto_pub" type="checkbox" checked={draft.auto_publish_enabled || false} onChange={(e) => set('auto_publish_enabled', e.target.checked)} className="h-4 w-4 accent-blue-600" />
            <label htmlFor="auto_pub" className="text-sm text-slate-700 dark:text-slate-200">Auto-publicacao ativa</label>
          </div>
          <Input label="Score minimo p/ auto-aprovar" type="number" step="0.05" value={String(draft.auto_approve_min_score)} onChange={(e) => set('auto_approve_min_score', Number(e.target.value))} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input label="Duracao alvo (s)" type="number" value={String(draft.target_duration_sec)} onChange={(e) => set('target_duration_sec', Number(e.target.value))} />
          <Input label="Max clips por ingest" type="number" value={String(draft.max_clips_per_ingest)} onChange={(e) => set('max_clips_per_ingest', Number(e.target.value))} />
          <Input label="Max posts por dia" type="number" value={String(draft.max_posts_per_day || 10)} onChange={(e) => set('max_posts_per_day', Number(e.target.value))} />
        </div>
      </section>

      {/* Legendas */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Captions className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">Legendas / Captions</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center gap-3">
            <input id="cap_en" type="checkbox" checked={draft.captions_enabled} onChange={(e) => set('captions_enabled', e.target.checked)} className="h-4 w-4 accent-blue-600" />
            <label htmlFor="cap_en" className="text-sm text-slate-700 dark:text-slate-200">Legendas ativas</label>
          </div>
          <Select label="Estilo" value={draft.captions_style} onChange={(e) => set('captions_style', e.target.value as any)} options={captionStyleOptions} />
        </div>
      </section>

      {/* Publicacao */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">Publicacao</h2>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Plataformas alvo</div>
          <div className="flex items-center gap-4">
            {platformCheckboxes.map((p) => (
              <div key={p.value} className="flex items-center gap-2">
                <input type="checkbox" checked={(draft.publish_platforms || []).includes(p.value)} onChange={() => togglePlatform(p.value)} className="h-4 w-4 accent-blue-600" />
                <span className="text-sm text-slate-700 dark:text-slate-200">{p.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Horarios otimos (UTC, separados por virgula)"
            value={hoursInput}
            onChange={(e) => {
              setHoursInput(e.target.value);
              const arr = e.target.value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n) && n >= 0 && n <= 23);
              set('optimal_hours', arr);
            }}
            placeholder="12, 18, 20"
          />
          <Input label="Intervalo minimo entre posts (min)" type="number" value={String(draft.min_post_interval_min || 90)} onChange={(e) => set('min_post_interval_min', Number(e.target.value))} />
        </div>
      </section>

      {/* Templates */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">Templates disponiveis</h2>
        </div>
        <div className="text-sm text-slate-500 dark:text-slate-400">
          vertical_crop, facecam_game, face_only, gameplay_only, podcast — definidos no tipo ClipTemplate. Personalizacao de templates adicional sera adicionada em versao futura.
        </div>
      </section>

      {/* Danger */}
      <section className="border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20 rounded-[6px] p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-red-900 dark:text-red-200">Danger zone</div>
            <div className="mt-1 text-xs text-red-800/80 dark:text-red-200/70">Reset do cache local (apenas frontend, nao afeta dados do servidor).</div>
          </div>
          <Button variant="danger" onClick={resetLocalCache}>
            <Trash2 className="h-4 w-4" /> Reset cache
          </Button>
        </div>
      </section>
    </div>
  );
};

export default Settings;
