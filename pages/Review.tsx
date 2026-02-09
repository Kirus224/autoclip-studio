import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError, mediaUrl } from '../apiClient';
import type { Clip, ClipStatus } from '../types';
import { useToast } from '../context/ToastContext';
import ClipPlayer from '../components/ClipPlayer';
import ScoreBreakdown from '../components/ScoreBreakdown';
import { Button } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { StatusBadge } from '../components/ui/Badge';
import { ArrowLeft, ArrowRight, Check, Film, Save, SkipForward, X } from 'lucide-react';

const Review: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['clips', 'review', 'candidate'],
    queryFn: () => api.clips.list({ status: 'candidate', sort: 'score:desc', page_size: 50 }),
  });

  const [queue, setQueue] = useState<Clip[]>([]);
  useEffect(() => {
    setQueue(data?.data || []);
  }, [data?.data]);

  const [idx, setIdx] = useState(0);
  const current = queue[idx];

  const [draftTitle, setDraftTitle] = useState('');
  const [draftHashtags, setDraftHashtags] = useState('');
  const [draftDesc, setDraftDesc] = useState('');

  useEffect(() => {
    if (!current) return;
    setDraftTitle(current.title || '');
    setDraftHashtags((current.hashtags || []).join(', '));
    setDraftDesc(current.description || '');
  }, [current?.id]);

  const removeCurrent = () => {
    setQueue((prev) => {
      const next = prev.filter((c) => c.id !== current?.id);
      // Keep index pointing at the next clip.
      if (idx >= next.length) setIdx(Math.max(0, next.length - 1));
      return next;
    });
  };

  const patch = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: any }) => api.clips.patch(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clips'] });
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao atualizar clip', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  const saveEdits = async () => {
    if (!current) return;
    await patch.mutateAsync({
      id: current.id,
      patch: {
        title: draftTitle.trim() || undefined,
        description: draftDesc.trim() || undefined,
        hashtags: draftHashtags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      },
    });
    pushToast({ kind: 'success', title: 'Edicao salva' });
  };

  const action = async (status: ClipStatus) => {
    if (!current) return;
    await patch.mutateAsync({ id: current.id, patch: { status } });
    pushToast({ kind: 'success', title: `Clip: ${status}` });
    removeCurrent();
  };

  const next = () => setIdx((p) => Math.min(queue.length - 1, p + 1));
  const prev = () => setIdx((p) => Math.max(0, p - 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as any)?.isContentEditable) return;

      const k = e.key.toLowerCase();
      if (k === 'j') next();
      if (k === 'k') prev();
      if (k === 'a') action('approved');
      if (k === 'r') action('rejected');
      if (k === 's') saveEdits();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [queue.length, idx, current?.id, draftTitle, draftHashtags, draftDesc]);

  const progress = useMemo(() => {
    const total = queue.length;
    const pos = total ? idx + 1 : 0;
    return { pos, total };
  }, [idx, queue.length]);

  if (isLoading) {
    return <div className="h-[70vh] flex items-center justify-center text-slate-500 dark:text-slate-400">Carregando review queue...</div>;
  }

  if (isError) {
    return (
      <EmptyState
        title="Falha ao carregar review"
        description={getApiError(error)?.message || 'Erro inesperado.'}
        icon={Film}
      />
    );
  }

  if (!current) {
    return (
      <EmptyState
        title="Tudo revisado"
        description="Sem candidatos pendentes no momento."
        icon={Check}
        action={
          <Button variant="secondary" onClick={() => qc.invalidateQueries({ queryKey: ['clips', 'review', 'candidate'] })}>
            Atualizar fila
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Fila de Revisao</div>
          <StatusBadge status={current.status} />
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">{progress.pos}/{progress.total}</div>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          Hotkeys: J/K navegar | A aprovar | R rejeitar | S salvar | Space play/pause | M mute
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-3">
          <ClipPlayer src={mediaUrl(current.video_url)} poster={mediaUrl(current.thumb_url)} autoPlay loop enableHotkeys />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={prev} disabled={idx === 0}>
                <ArrowLeft className="h-4 w-4" /> Anterior (K)
              </Button>
              <Button variant="secondary" size="sm" onClick={next} disabled={idx >= queue.length - 1}>
                Proximo (J) <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => action('approved')} disabled={patch.isPending}>
                <Check className="h-4 w-4" /> Aprovar (A)
              </Button>
              <Button variant="secondary" size="sm" onClick={() => action('rejected')} disabled={patch.isPending}>
                <X className="h-4 w-4" /> Rejeitar (R)
              </Button>
              <Button variant="secondary" size="sm" onClick={saveEdits} disabled={patch.isPending}>
                <Save className="h-4 w-4" /> Salvar (S)
              </Button>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              score <span className="font-semibold text-slate-900 dark:text-slate-50">{(current.score * 100).toFixed(0)}</span> | dur{' '}
              <span className="font-mono">{Math.round(current.duration_sec)}s</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Edicao rapida</div>
            <Input label="Title" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
            <Input label="Hashtags" value={draftHashtags} onChange={(e) => setDraftHashtags(e.target.value)} placeholder="#viral, #shorts" />
            <Textarea label="Description" value={draftDesc} onChange={(e) => setDraftDesc(e.target.value)} rows={3} />
          </div>

          <ScoreBreakdown breakdown={current.score_breakdown} />

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-2">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Sugestoes</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">transcript</div>
            <div className="text-sm text-slate-700 dark:text-slate-200 line-clamp-6 whitespace-pre-wrap">
              {current.transcript || 'Sem transcricao.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Review;
