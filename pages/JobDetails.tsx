import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../apiClient';
import { Button } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import LogViewer from '../components/LogViewer';
import { StatusBadge } from '../components/ui/Badge';
import { formatDateTime } from '../utils/datetime';
import { ArrowLeft, Cpu } from 'lucide-react';

const JobDetails: React.FC = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['jobs', 'detail', jobId],
    queryFn: () => api.jobs.get(jobId as string),
    enabled: !!jobId,
    refetchInterval: (q) => {
      const st = (q.state.data as any)?.status;
      return st === 'queued' || st === 'running' ? 2000 : false;
    },
  });

  if (isLoading) return <div className="text-sm text-slate-500 dark:text-slate-400">Carregando job...</div>;

  if (isError || !data) {
    return (
      <EmptyState
        title="Job nao encontrado"
        description={getApiError(error)?.message || 'Falha ao carregar job.'}
        icon={Cpu}
        action={
          <Link to="/">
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
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight truncate">Job</h1>
            <StatusBadge status={data.status} />
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono break-all">{data.id}</div>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">type</div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">{data.type}</div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">created {formatDateTime(data.created_at)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 space-y-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Params</div>
          <pre className="text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-[6px] p-3 overflow-auto max-h-[420px] whitespace-pre-wrap">
            {JSON.stringify(data.params || {}, null, 2)}
          </pre>
        </div>
        <div className="xl:col-span-2">
          <LogViewer logs={data.logs} />
        </div>
      </div>
    </div>
  );
};

export default JobDetails;
