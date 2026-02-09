import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError, mediaUrl } from '../apiClient';
import { useToast } from '../context/ToastContext';
import type { Clip, PublishPlatform } from '../types';
import { formatDateTime } from '../utils/datetime';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { StatusBadge } from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import ClipPlayer from '../components/ClipPlayer';
import ScoreBreakdown from '../components/ScoreBreakdown';
import { ArrowLeft, Check, Film, RefreshCw, Speech, Upload, X } from 'lucide-react';

const platformOptions: { value: PublishPlatform; label: string }[] = [
  { value: 'youtube_shorts', label: 'YouTube Shorts' },
  { value: 'tiktok', label: 'TikTok' },
];

const ClipDetails: React.FC = () => {
  const { clipId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['clips', 'detail', clipId],
    queryFn: () => api.clips.get(clipId as string),
    enabled: !!clipId,
  });

  const clip = data as Clip | undefined;

  const patchMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Clip> }) =>
      api.clips.patch(id, {
        status: patch.status as any,
        title: patch.title,
        description: patch.description,
        hashtags: patch.hashtags as any,
        template: patch.template,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clips'] });
      qc.invalidateQueries({ queryKey: ['clips', 'detail', clipId] });
      pushToast({ kind: 'success', title: 'Clip atualizado' });
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao salvar', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  const rerender = useMutation({
    mutationFn: () => api.clips.rerender(clipId as string),
    onSuccess: () => pushToast({ kind: 'success', title: 'Re-render enfileirado' }),
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao rerender', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  const recaptions = useMutation({
    mutationFn: () => api.clips.recaptions(clipId as string),
    onSuccess: () => pushToast({ kind: 'success', title: 'Legendas enfileiradas' }),
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao recaptions', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [preset, setPreset] = useState('');

  useEffect(() => {
    if (!clip) return;
    setTitle(clip.title || '');
    setDescription(clip.description || '');
    setHashtags((clip.hashtags || []).join(', '));
    setPreset(clip.template || '');
  }, [clip?.id]);

  const save = async () => {
    if (!clip) return;
    await patchMutation.mutateAsync({
      id: clip.id,
      patch: {
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        hashtags: hashtags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        template: preset.trim() || undefined,
      } as any,
    });
  };

  const approve = async () => {
    if (!clip) return;
    await patchMutation.mutateAsync({ id: clip.id, patch: { status: 'approved' } as any });
  };

  const reject = async () => {
    if (!clip) return;
    await patchMutation.mutateAsync({ id: clip.id, patch: { status: 'rejected' } as any });
  };

  // Publish modal
  const [pubOpen, setPubOpen] = useState(false);
  const [pubPlatform, setPubPlatform] = useState<PublishPlatform>('youtube_shorts');
  const [accountId, setAccountId] = useState('');
  const [scheduledFor, setScheduledFor] = useState(''); // ISO string

  const { data: accounts } = useQuery({
    queryKey: ['publishing', 'accounts'],
    queryFn: api.publishing.accounts,
  });

  const accountOptions = useMemo(() => {
    const list = (accounts || []).filter((a) => a.platform === pubPlatform);
    const opts = list.map((a) => ({ value: a.id, label: `${a.display_name} (${a.status})` }));
    return [{ value: '', label: 'selecione...' }, ...opts];
  }, [accounts, pubPlatform]);

  const publishNow = useMutation({
    mutationFn: async () => {
      if (!clipId) throw new Error('missing clipId');
      return api.publishing.publish({ clip_ids: [clipId], platforms: [pubPlatform], account_ids: accountId ? [accountId] : [], schedule_mode: 'now' });
    },
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Job de publicacao criado' });
      qc.invalidateQueries({ queryKey: ['posts'] });
      setPubOpen(false);
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao publicar', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  const schedule = useMutation({
    mutationFn: async () => {
      if (!clipId) throw new Error('missing clipId');
      return api.publishing.publish({ clip_ids: [clipId], platforms: [pubPlatform], account_ids: accountId ? [accountId] : [], schedule_mode: 'custom', scheduled_for: scheduledFor });
    },
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Job agendado criado' });
      qc.invalidateQueries({ queryKey: ['posts'] });
      setPubOpen(false);
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao agendar', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  if (isLoading) {
    return <div className="text-sm text-slate-500 dark:text-slate-400">Carregando clip...</div>;
  }

  if (isError || !clip) {
    return (
      <EmptyState
        title="Clip nao encontrado"
        description={getApiError(error)?.message || 'Falha ao carregar clip.'}
        icon={Film}
        action={
          <Link to="/clips">
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
              onClick={() => navigate(-1)}
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight truncate">
              {clip.title || 'Clip'}
            </h1>
            <StatusBadge status={clip.status} />
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono break-all">{clip.id}</div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            updated {formatDateTime(clip.updated_at)} | score {(clip.score * 100).toFixed(0)} | dur {Math.round(clip.duration_sec)}s
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={approve} disabled={patchMutation.isPending}>
            <Check className="h-4 w-4" /> Aprovar
          </Button>
          <Button variant="secondary" onClick={reject} disabled={patchMutation.isPending}>
            <X className="h-4 w-4" /> Rejeitar
          </Button>
          <Button variant="secondary" onClick={() => rerender.mutate()} disabled={rerender.isPending}>
            <RefreshCw className="h-4 w-4" /> Re-render
          </Button>
          <Button variant="secondary" onClick={() => recaptions.mutate()} disabled={recaptions.isPending}>
            <Speech className="h-4 w-4" /> Regerar legendas
          </Button>
          <Button onClick={() => setPubOpen(true)}>
            <Upload className="h-4 w-4" /> Publicar
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-4">
          <ClipPlayer src={mediaUrl(clip.video_url)} poster={mediaUrl(clip.thumb_url)} enableHotkeys />
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Editar metadata</div>
            <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
            <Input label="Hashtags (comma-separated)" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
            <Input label="Template" value={preset} onChange={(e) => setPreset(e.target.value)} placeholder="vertical_crop" />
            <div className="flex items-center justify-end">
              <Button variant="secondary" onClick={save} disabled={patchMutation.isPending}>
                {patchMutation.isPending ? 'Salvando...' : 'Salvar'}
              </Button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Transcricao</div>
            <div className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
              {clip.transcript || 'Sem transcricao.'}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Captions (SRT)</div>
            <pre className="text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-[6px] p-3 overflow-auto max-h-[320px] whitespace-pre-wrap">
              {clip.captions_srt || 'Sem SRT.'}
            </pre>
          </div>
        </div>

        <div className="space-y-4">
          <ScoreBreakdown breakdown={clip.score_breakdown} />

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-2">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Info</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              source_id: <span className="font-mono">{clip.source_id}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              ingest_id: <span className="font-mono">{clip.ingest_id || '-'}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              created: <span className="font-mono">{formatDateTime(clip.created_at)}</span>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={pubOpen}
        onClose={() => setPubOpen(false)}
        title="Criar Job de Publicacao"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setPubOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="secondary"
              onClick={() => publishNow.mutate()}
              disabled={!accountId || publishNow.isPending || schedule.isPending}
            >
              {publishNow.isPending ? 'Publicando...' : 'Publicar agora'}
            </Button>
            <Button
              onClick={() => schedule.mutate()}
              disabled={!accountId || !scheduledFor || publishNow.isPending || schedule.isPending}
            >
              {schedule.isPending ? 'Agendando...' : 'Agendar'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Platform"
            value={pubPlatform}
            onChange={(e) => {
              setPubPlatform(e.target.value as PublishPlatform);
              setAccountId('');
            }}
            options={platformOptions}
          />
          <Select
            label="Account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            options={accountOptions}
          />
          <Input
            label="scheduled_for (ISO 8601, opcional)"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
            placeholder="2026-02-08T13:00:00-03:00"
            hint="Se vazio, use Publicar agora. Se preenchido, envia POST /publishing/schedule."
          />
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Importante: tokens de YouTube/Instagram nunca ficam no frontend. Aqui enviamos apenas o job para a API.
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ClipDetails;
