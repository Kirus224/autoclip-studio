import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../apiClient';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import LogViewer from '../components/LogViewer';
import { formatDateTime } from '../utils/datetime';
import { ArrowLeft, ExternalLink, HardDrive, RefreshCw } from 'lucide-react';

const IngestDetails: React.FC = () => {
  const { ingestId } = useParams();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['ingests', 'detail', ingestId],
    queryFn: () => api.ingests.get(ingestId as string),
    enabled: !!ingestId,
  });

  const reprocess = useMutation({
    mutationFn: () => api.jobs.create({ type: 'full_pipeline', params: { ingest_id: ingestId } }),
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Job criado', message: 'Reprocess enfileirado.' });
      qc.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao criar job', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  if (isLoading) {
    return <div className="text-sm text-slate-500 dark:text-slate-400">Carregando ingest...</div>;
  }

  if (isError || !data) {
    return (
      <EmptyState
        title="Ingest nao encontrado"
        description={getApiError(error)?.message || 'Falha ao carregar ingest.'}
        icon={HardDrive}
        action={
          <Link to="/ingests">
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
            <Link to="/ingests" className="text-slate-500 hover:text-slate-900 dark:hover:text-white">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight truncate">Ingest</h1>
            <StatusBadge status={data.status} />
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono break-all">{data.id}</div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => reprocess.mutate()} disabled={reprocess.isPending}>
            <RefreshCw className="h-4 w-4" /> {reprocess.isPending ? 'Criando...' : 'Reprocess'}
          </Button>
          {data.video_url ? (
            <a href={data.video_url} target="_blank" rel="noreferrer">
              <Button variant="secondary">
                Abrir video <ExternalLink className="h-4 w-4" />
              </Button>
            </a>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Resumo</div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">source_id</div>
              <div className="mt-1 text-xs font-mono text-slate-700 dark:text-slate-200 break-all">{data.source_id}</div>
            </div>
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">created</div>
              <div className="mt-1 text-xs text-slate-700 dark:text-slate-200">{formatDateTime(data.created_at)}</div>
            </div>
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">started</div>
              <div className="mt-1 text-xs text-slate-700 dark:text-slate-200">{data.started_at ? formatDateTime(data.started_at) : '-'}</div>
            </div>
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">ended</div>
              <div className="mt-1 text-xs text-slate-700 dark:text-slate-200">{data.ended_at ? formatDateTime(data.ended_at) : '-'}</div>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Timeline/logs dependem do backend preencher `logs`, `started_at` e `ended_at`.
          </div>
        </div>

        <div className="xl:col-span-2 space-y-3">
          <LogViewer logs={data.logs} />
        </div>
      </div>
    </div>
  );
};

export default IngestDetails;

