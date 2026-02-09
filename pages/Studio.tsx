import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError, mediaUrl } from '../apiClient';
import type { Clip, ClipTemplate, PublishPlatform, PublishingAccount } from '../types';
import { useToast } from '../context/ToastContext';
import ClipPlayer from '../components/ClipPlayer';
import LogViewer from '../components/LogViewer';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { StatusBadge } from '../components/ui/Badge';
import {
  Check,
  Wand2,
  Captions,
  RefreshCw,
  Upload,
  X,
  Film,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const templateOptions: { value: ClipTemplate; label: string }[] = [
  { value: 'vertical_crop', label: 'Vertical (9:16)' },
  { value: 'facecam_game', label: 'Facecam + Game' },
  { value: 'face_only', label: 'Só Face' },
  { value: 'gameplay_only', label: 'Só Gameplay' },
  { value: 'podcast', label: 'Podcast' },
];

const platformOptions: { value: PublishPlatform; label: string }[] = [
  { value: 'youtube_shorts', label: 'YouTube Shorts' },
  { value: 'tiktok', label: 'TikTok' },
];

const parseTags = (s: string) =>
  s
    .split(',')
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean);

const Studio: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();

  const initialClipId = sp.get('clip') || '';
  const ingestFilter = sp.get('ingest') || '';
  const jobId = sp.get('job') || '';
  const [selectedId, setSelectedId] = useState<string>(initialClipId);
  const [showOld, setShowOld] = useState<boolean>(false);
  const [logsOpen, setLogsOpen] = useState<boolean>(() => !!jobId);
  const [editOpen, setEditOpen] = useState<boolean>(false);

  // Keep state in sync if user opens from Meus Vídeos (/?clip=...)
  useEffect(() => {
    const next = sp.get('clip') || '';
    if (next !== selectedId) setSelectedId(next);
  }, [sp.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: job } = useQuery({
    queryKey: ['jobs', jobId],
    queryFn: () => api.jobs.get(jobId),
    enabled: !!jobId,
    refetchInterval: (q) => {
      const st = (q.state.data as any)?.status;
      return st === 'queued' || st === 'running' ? 1500 : false;
    },
  });

  const { data: candidates, isLoading: isLoadingCandidates } = useQuery({
    queryKey: ['clips', 'studio', 'candidates', ingestFilter],
    queryFn: () => api.clips.list({
      status: 'candidate',
      ingest_id: ingestFilter || undefined,
      sort: 'score:desc',
      page: 1,
      page_size: 50,
    } as any),
    refetchInterval: () => (job?.status === 'queued' || job?.status === 'running') ? 1500 : false,
  });

  const { data: approved, isLoading: isLoadingApproved } = useQuery({
    queryKey: ['clips', 'studio', 'approved', ingestFilter],
    queryFn: () => api.clips.list({
      status: 'approved',
      ingest_id: ingestFilter || undefined,
      sort: 'updated_at:desc',
      page: 1,
      page_size: 50,
    } as any),
    refetchInterval: () => (job?.status === 'queued' || job?.status === 'running') ? 1500 : false,
  });

  const { data: clip, isLoading: isLoadingClip } = useQuery({
    queryKey: ['clips', 'studio', 'clip', selectedId],
    queryFn: () => api.clips.get(selectedId),
    enabled: !!selectedId,
  });

  const { data: accounts } = useQuery({
    queryKey: ['publishing', 'accounts'],
    queryFn: () => api.publishing.accounts(),
  });

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [tags, setTags] = useState('');
  const [template, setTemplate] = useState<ClipTemplate>('vertical_crop');
  const [platform, setPlatform] = useState<PublishPlatform>('youtube_shorts');
  const [accountId, setAccountId] = useState<string>('');

  useEffect(() => {
    if (!clip) return;
    setTitle(clip.title || '');
    setDesc(clip.description || '');
    setTags((clip.hashtags || []).join(', '));
    setTemplate(clip.template || 'vertical_crop');
  }, [clip?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const publishableAccounts = useMemo(() => {
    const list = (accounts || []) as PublishingAccount[];
    return list.filter((a) => a.platform === platform);
  }, [accounts, platform]);

  const accountOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Selecione...' }];
    for (const a of publishableAccounts) opts.push({ value: a.id, label: a.display_name });
    return opts;
  }, [publishableAccounts]);

  useEffect(() => {
    if (publishableAccounts.length > 0 && !accountId) setAccountId(publishableAccounts[0].id);
  }, [publishableAccounts.map((a) => a.id).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const patchMutation = useMutation({
    mutationFn: (data: { id: string; patch: Partial<Clip> }) => api.clips.patch(data.id, data.patch as any),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clips'] });
      pushToast({ kind: 'success', title: 'Salvo' });
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }),
  });

  const rerenderMutation = useMutation({
    mutationFn: (id: string) => api.clips.rerender(id),
    onSuccess: (job) => {
      pushToast({ kind: 'success', title: 'Render iniciado', message: `Job ${job.id}` });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      const next = new URLSearchParams(sp);
      next.set('job', job.id);
      setSp(next, { replace: true });
      setLogsOpen(true);
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha no render', message: getApiError(err)?.message || '' }),
  });

  const recaptionsMutation = useMutation({
    mutationFn: (id: string) => api.clips.recaptions(id),
    onSuccess: (job) => {
      pushToast({ kind: 'success', title: 'Legendas iniciadas', message: `Job ${job.id}` });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      const next = new URLSearchParams(sp);
      next.set('job', job.id);
      setSp(next, { replace: true });
      setLogsOpen(true);
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha nas legendas', message: getApiError(err)?.message || '' }),
  });

  const publishMutation = useMutation({
    mutationFn: (payload: { clipId: string; platform: PublishPlatform; accountId: string }) =>
      api.publishing.publish({
        clip_ids: [payload.clipId],
        platforms: [payload.platform],
        account_ids: [payload.accountId],
        schedule_mode: 'now',
      }),
    onSuccess: (job) => {
      pushToast({ kind: 'success', title: 'Postagem iniciada', message: `Job ${job.id}` });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      const next = new URLSearchParams(sp);
      next.set('job', job.id);
      setSp(next, { replace: true });
      setLogsOpen(true);
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao postar', message: getApiError(err)?.message || '' }),
  });

  const selectClip = (id: string) => {
    setSelectedId(id);
    const next = new URLSearchParams(sp);
    next.set('clip', id);
    setSp(next, { replace: true });
  };

  const saveEdits = async () => {
    if (!clip) return;
    await patchMutation.mutateAsync({
      id: clip.id,
      patch: {
        title: title.trim(),
        description: desc.trim(),
        hashtags: parseTags(tags),
        template,
      } as any,
    });
  };

  const applyAndRender = async () => {
    if (!clip) return;
    try {
      await saveEdits();
      rerenderMutation.mutate(clip.id);
    } catch {
      // errors already handled
    }
  };

  const quickStatus = async (status: Clip['status']) => {
    if (!clip) return;
    await patchMutation.mutateAsync({ id: clip.id, patch: { status } as any });
  };

  const leftCandidates = (candidates?.data || []) as Clip[];
  const leftApproved = (approved?.data || []) as Clip[];

  const RECENT_HOURS = 72;
  const recentCut = Date.now() - RECENT_HOURS * 3600 * 1000;
  const filterOld = (list: Clip[]) => {
    if (ingestFilter) return list;
    if (showOld) return list;
    return list.filter((c) => {
      const t = new Date(c.created_at || c.updated_at || 0).getTime();
      return Number.isFinite(t) && t >= recentCut;
    });
  };

  const visibleCandidates = filterOld(leftCandidates);
  const visibleApproved = filterOld(leftApproved);

  // Auto-pick a clip only when the page was opened in a context that expects automation output.
  useEffect(() => {
    if (selectedId) return;
    if (!ingestFilter && !jobId && !initialClipId) return;
    const first = visibleCandidates[0]?.id || visibleApproved[0]?.id;
    if (!first) return;
    setSelectedId(first);
    const next = new URLSearchParams(sp);
    next.set('clip', first);
    setSp(next, { replace: true });
  }, [ingestFilter, jobId, visibleCandidates.map((c) => c.id).join('|'), visibleApproved.map((c) => c.id).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const needsSelection = !ingestFilter && !jobId && !selectedId;
  const lastJobError = useMemo(() => {
    const logs = (job as any)?.logs || [];
    for (let i = logs.length - 1; i >= 0; i--) {
      if (logs[i]?.level === 'error') return logs[i];
    }
    return null;
  }, [jobId, (job as any)?.status, ((job as any)?.logs || []).length]);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Postagem</h1>
          <p className="mt-1 text-sm text-slate-400">
            Automático por padrão. Se algo não ficou legal, edite e re-renderize aqui.
          </p>
          {job ? (
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/50 border border-slate-700/40">
              <span className="text-[11px] text-slate-400">Automatizando:</span>
              <span className="text-[11px] font-bold text-white">Job {job.id}</span>
              <StatusBadge status={job.status as any} />
              {typeof (job as any).progress === 'number' ? (
                <span className="text-[11px] text-slate-400">{Math.round((job as any).progress)}%</span>
              ) : null}
            </div>
          ) : null}
          {job?.status === 'failed' && lastJobError ? (
            <div className="mt-2 text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
              <span className="font-bold">Erro:</span> {String(lastJobError.message || '').slice(0, 220)}
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {!ingestFilter ? (
            <Button
              variant="ghost"
              onClick={() => setShowOld((v) => !v)}
              className="text-white/80 hover:text-white"
              title="Alterna entre recentes e antigos"
            >
              {showOld ? 'Ocultar antigos' : 'Mostrar antigos'}
            </Button>
          ) : (
            <Button
              variant="ghost"
              onClick={() => {
                const next = new URLSearchParams(sp);
                next.delete('ingest');
                next.delete('job');
                setSp(next, { replace: true });
              }}
              className="text-white/80 hover:text-white"
              title="Voltar para a fila geral"
            >
              Limpar filtro
            </Button>
          )}
          <Button variant="ghost" onClick={() => navigate('/clips')} className="text-white/80 hover:text-white">
            <Film className="h-4 w-4" /> Meus Vídeos
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Queue */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-slate-900/60 border border-slate-800/60 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">Fila (Candidate)</div>
              <div className="text-[11px] text-slate-500">{isLoadingCandidates ? '...' : `${visibleCandidates.length}`}</div>
            </div>
            <div className="mt-3 space-y-2 max-h-[360px] overflow-auto pr-1">
              {isLoadingCandidates ? (
                <div className="py-8 text-center text-sm text-slate-500">Carregando...</div>
              ) : needsSelection ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  Selecione um clipe no <span className="text-white font-semibold">B.O.</span> (Automações) ou abra um vídeo em <span className="text-white font-semibold">Meus Vídeos</span>.
                </div>
              ) : visibleCandidates.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">Nenhum clip candidato.</div>
              ) : (
                visibleCandidates.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => selectClip(c.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      selectedId === c.id
                        ? 'bg-blue-600/15 border-blue-500/30'
                        : 'bg-slate-800/40 border-slate-700/30 hover:bg-slate-800/60 hover:border-slate-600/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[12px] font-bold text-slate-200 truncate">{c.title || 'Clip'}</div>
                      <div className="text-[11px] font-extrabold text-amber-300">{Math.round((c.score || 0) * 100)}%</div>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <StatusBadge status={c.status} />
                      <div className="text-[11px] text-slate-500 truncate">{c.template}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800/60 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">Prontos Para Postar</div>
              <div className="text-[11px] text-slate-500">{isLoadingApproved ? '...' : `${visibleApproved.length}`}</div>
            </div>
            <div className="mt-3 space-y-2 max-h-[260px] overflow-auto pr-1">
              {isLoadingApproved ? (
                <div className="py-8 text-center text-sm text-slate-500">Carregando...</div>
              ) : needsSelection ? (
                <div className="py-8 text-center text-sm text-slate-500">Nada para mostrar ainda.</div>
              ) : visibleApproved.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">Nenhum clip aprovado.</div>
              ) : (
                visibleApproved.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => selectClip(c.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      selectedId === c.id
                        ? 'bg-emerald-500/10 border-emerald-500/25'
                        : 'bg-slate-800/40 border-slate-700/30 hover:bg-slate-800/60 hover:border-slate-600/40'
                    }`}
                  >
                    <div className="text-[12px] font-bold text-slate-200 truncate">{c.title || 'Clip'}</div>
                    <div className="mt-1 flex items-center gap-2">
                      <StatusBadge status={c.status} />
                      <div className="text-[11px] text-slate-500 truncate">{c.template}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Editor */}
        <div className="lg:col-span-8 space-y-3">
          <div className="bg-slate-900/60 border border-slate-800/60 rounded-2xl overflow-hidden">
            {!selectedId ? (
              <div className="py-16 text-center text-sm text-slate-500">Selecione um clipe na fila.</div>
            ) : isLoadingClip ? (
              <div className="py-16 text-center text-sm text-slate-500">Carregando clipe...</div>
            ) : !clip ? (
              <div className="py-16 text-center text-sm text-slate-500">Clip não encontrado.</div>
            ) : (
              <div>
                <div className="p-4 border-b border-slate-800/60 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{clip.title || 'Clip'}</div>
                    <div className="mt-1 flex items-center gap-2">
                      <StatusBadge status={clip.status} />
                      <span className="text-[11px] text-slate-500">Score: {(clip.score * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {clip.status === 'candidate' && (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => quickStatus('approved')} disabled={patchMutation.isPending}>
                          <Check className="h-4 w-4" /> Aprovar
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => quickStatus('rejected')} disabled={patchMutation.isPending}>
                          <X className="h-4 w-4" /> Rejeitar
                        </Button>
                      </>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditOpen((v) => !v)}
                      title="Modo automático: só edite se quiser"
                    >
                      {editOpen ? 'Fechar edição' : 'Editar'}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => qc.invalidateQueries({ queryKey: ['clips'] })}>
                      <RefreshCw className="h-4 w-4" /> Atualizar
                    </Button>
                  </div>
                </div>

                <div className="p-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="rounded-xl overflow-hidden border border-slate-800/60 bg-black/20">
                      {clip.video_url ? (
                        <ClipPlayer
                          src={mediaUrl(clip.video_url)}
                          poster={mediaUrl(clip.thumb_url)}
                          enableHotkeys
                          aspect="9:16"
                          className="mx-auto max-w-[420px]"
                        />
                      ) : (
                        <div className="mx-auto max-w-[420px] aspect-[9/16] flex items-center justify-center text-sm text-slate-500 bg-black/30">
                          {(job?.status === 'queued' || job?.status === 'running') ? 'Processando automaticamente...' : 'Sem vídeo renderizado ainda.'}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-800/60 bg-slate-950/30 px-3 py-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-300">Timeline</span>
                        <span className="text-[11px] text-slate-500">{Math.round(clip.duration_sec)}s</span>
                      </div>
                      <div className="mt-2 h-9 rounded-lg bg-gradient-to-r from-slate-800/70 to-slate-900/70 border border-slate-700/40 relative overflow-hidden">
                        <div className="absolute inset-y-0 left-[12%] right-[12%] bg-gradient-to-r from-blue-500/20 to-violet-500/10" />
                        <div className="absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">
                          Corte automático (ajuste depois se quiser)
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => rerenderMutation.mutate(clip.id)}
                        disabled={rerenderMutation.isPending || patchMutation.isPending}
                      >
                        <Wand2 className="h-4 w-4" /> Renderizar
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => recaptionsMutation.mutate(clip.id)}
                        disabled={recaptionsMutation.isPending}
                      >
                        <Captions className="h-4 w-4" /> Auto-legendas
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className={`${editOpen ? '' : 'opacity-75'} transition-opacity`}>
                      <div className="grid grid-cols-1 gap-2">
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 mb-1">Template</div>
                          <Select
                            value={template}
                            onChange={(e) => setTemplate(e.target.value as ClipTemplate)}
                            className="w-full"
                            options={templateOptions}
                            disabled={!editOpen}
                          />
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 mb-1">Título</div>
                          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título do clipe" disabled={!editOpen} />
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 mb-1">Descrição</div>
                          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descrição curta" disabled={!editOpen} />
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 mb-1">Hashtags (separadas por vírgula)</div>
                          <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="viral, shorts, gaules" disabled={!editOpen} />
                        </div>
                      </div>

                      {editOpen ? (
                        <div className="flex items-center gap-2 mt-3">
                          <Button
                            variant="primary"
                            onClick={saveEdits}
                            disabled={!clip || patchMutation.isPending}
                            className="flex-1"
                          >
                            Salvar ajustes
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={applyAndRender}
                            disabled={!clip || rerenderMutation.isPending || patchMutation.isPending}
                            className="flex-1"
                          >
                            Aplicar e renderizar
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-3 text-[11px] text-slate-500">
                          Modo automático ligado: edite só se quiser.
                        </div>
                      )}
                    </div>

                    <div className="border border-slate-800/60 rounded-xl p-3 bg-slate-900/40">
                      <div className="text-sm font-bold text-white mb-2">Postagem</div>
                      {!clip.video_url ? (
                        <div className="text-sm text-slate-500">Renderize o vídeo antes de postar.</div>
                      ) : !['approved', 'rendered', 'published'].includes(clip.status as any) ? (
                        <div className="text-sm text-slate-500">Aprove o clipe para liberar a postagem.</div>
                      ) : (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <div className="text-[11px] font-bold text-slate-400 mb-1">Plataforma</div>
                              <Select
                                value={platform}
                                onChange={(e) => setPlatform(e.target.value as PublishPlatform)}
                                className="w-full"
                                options={platformOptions}
                              />
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-slate-400 mb-1">Conta</div>
                              <Select
                                value={accountId}
                                onChange={(e) => setAccountId(e.target.value)}
                                className="w-full"
                                options={accountOptions}
                              />
                            </div>
                          </div>
                          <Button
                            variant="primary"
                            onClick={() => publishMutation.mutate({ clipId: clip.id, platform, accountId })}
                            disabled={!accountId || publishMutation.isPending}
                            className="w-full"
                          >
                            <Upload className="h-4 w-4" /> Postar agora (automático)
                          </Button>
                          <div className="text-[11px] text-slate-500">
                            Dica: se a conta não aparecer aqui, configure em Publicação/Configurações.
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-500">
            Atalho: clique em um clipe em “Meus Vídeos” e use “Postagem” para cair direto aqui.
          </div>
        </div>
      </div>

      {/* Logs panel (stays in Postagem; no more redirect to /jobs) */}
      {jobId ? (
        <div className="bg-slate-900/60 border border-slate-800/60 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setLogsOpen((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">Processamento</span>
              {job ? <StatusBadge status={job.status as any} /> : null}
              <span className="text-[11px] text-slate-500 font-mono">Job {jobId}</span>
            </div>
            {logsOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
          </button>
          {logsOpen ? (
            <div className="p-4">
              <LogViewer logs={(job as any)?.logs || []} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default Studio;
