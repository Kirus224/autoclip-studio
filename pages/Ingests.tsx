import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../apiClient';
import type { Ingest, IngestCreate, Source } from '../types';
import { useToast } from '../context/ToastContext';
import { DataTable, type SortState } from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { formatDateTime } from '../utils/datetime';
import { ExternalLink, FileVideo, HardDrive, ArrowRight, Plus } from 'lucide-react';

const statusOptions: { value: string; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'queued', label: 'Na fila' },
  { value: 'downloading', label: 'Baixando' },
  { value: 'processing', label: 'Processando' },
  { value: 'failed', label: 'Falhou' },
  { value: 'done', label: 'Concluido' },
];

const fmtDuration = (sec?: number) => {
  if (!sec && sec !== 0) return '-';
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${String(r).padStart(2, '0')}s`;
};

const Ingests: React.FC = () => {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const qc = useQueryClient();
  const { pushToast } = useToast();

  const [page, setPage] = useState<number>(() => Number(sp.get('page') || 1) || 1);
  const [pageSize] = useState<number>(() => Number(sp.get('page_size') || 25) || 25);
  const [status, setStatus] = useState<string>(() => sp.get('status') || 'all');
  const [sourceId, setSourceId] = useState<string>(() => sp.get('source_id') || '');
  const [sort, setSort] = useState<SortState | null>({ key: 'created_at', dir: 'desc' });

  // Create ingest modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cSourceId, setCSourceId] = useState('');
  const [cRawUrl, setCRawUrl] = useState('');

  const { data: sourcesData, isLoading: isLoadingSources } = useQuery({
    queryKey: ['sources', 'options', 'ingests'],
    queryFn: () => api.sources.list({ page: 1, page_size: 200, sort: 'created_at:desc' }),
    enabled: createOpen,
  });

  const sourceOptions = useMemo(() => {
    const sources = sourcesData?.data || [];
    const opts = sources.map((s: Source) => ({
      value: s.id,
      label: `${s.name} (${s.platform}) - ${s.platform_id}`,
    }));
    return [{ value: '', label: opts.length ? 'selecione...' : 'nenhuma fonte cadastrada' }, ...opts];
  }, [sourcesData?.data]);

  useEffect(() => {
    if (!createOpen) return;
    if (cSourceId) return;
    const first = sourcesData?.data?.[0];
    if (first?.id) setCSourceId(first.id);
  }, [createOpen, sourcesData?.data, cSourceId]);

  const createMutation = useMutation({
    mutationFn: api.ingests.create,
    onSuccess: (ingest: Ingest) => {
      pushToast({ kind: 'success', title: 'Ingest criado', message: 'Registro criado com sucesso.' });
      qc.invalidateQueries({ queryKey: ['ingests'] });
      setCreateOpen(false);
      setCRawUrl('');
      navigate(`/ingests/${ingest.id}`);
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao criar ingest', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  const submitCreate = async () => {
    const payload: IngestCreate = {
      source_id: cSourceId,
      video_url: cRawUrl.trim(),
    };

    if (!payload.source_id) {
      pushToast({ kind: 'error', title: 'Selecione uma fonte' });
      return;
    }
    if (!payload.video_url) {
      pushToast({ kind: 'error', title: 'Informe a URL do video' });
      return;
    }

    await createMutation.mutateAsync(payload);
  };

  useEffect(() => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', String(page));
      next.set('page_size', String(pageSize));
      if (status !== 'all') next.set('status', status);
      else next.delete('status');
      if (sourceId) next.set('source_id', sourceId);
      else next.delete('source_id');
      return next;
    });
  }, [page, pageSize, status, sourceId, setSp]);

  const params = useMemo(() => {
    const sortParam = sort ? `${sort.key}:${sort.dir}` : undefined;
    return {
      page,
      page_size: pageSize,
      sort: sortParam,
      status: status !== 'all' ? (status as Ingest['status']) : undefined,
      source_id: sourceId || undefined,
    };
  }, [page, pageSize, status, sourceId, sort]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['ingests', params],
    queryFn: () => api.ingests.list(params),
  });

  const rows = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">Ingests</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Videos baixados e processados pelo pipeline.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Novo Ingest
        </Button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Select
            label="Status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            options={statusOptions}
          />
          <Input
            label="source_id"
            value={sourceId}
            onChange={(e) => {
              setPage(1);
              setSourceId(e.target.value);
            }}
            placeholder="Filtrar por source_id"
          />
          <div className="flex items-end">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Tip: clique em uma linha para ver detalhes (timeline/logs) e reprocess.
            </div>
          </div>
        </div>
      </div>

      <DataTable<Ingest>
        data={rows}
        rowKey={(i) => i.id}
        loading={isLoading}
        sort={sort}
        onSortChange={setSort}
        page={pagination?.page}
        pageSize={pagination?.page_size}
        total={pagination?.total}
        onPageChange={setPage}
        empty={<EmptyState title="Sem ingests" description="Sem registros para exibir." icon={HardDrive} />}
        columns={[
          {
            key: 'created_at',
            header: 'created',
            sortable: true,
            className: 'w-[170px]',
            cell: (i) => <span className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(i.created_at)}</span>,
          },
          {
            key: 'source_id',
            header: 'source_id',
            className: 'w-[220px]',
            cell: (i) => <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{i.source_id}</span>,
          },
          {
            key: 'status',
            header: 'status',
            className: 'w-[130px]',
            cell: (i) => <StatusBadge status={i.status} />,
          },
          {
            key: 'started_at',
            header: 'start',
            className: 'w-[170px]',
            cell: (i) => (i.started_at ? <span className="text-xs">{formatDateTime(i.started_at)}</span> : <span className="text-xs text-slate-400">-</span>),
          },
          {
            key: 'ended_at',
            header: 'end',
            className: 'w-[170px]',
            cell: (i) => (i.ended_at ? <span className="text-xs">{formatDateTime(i.ended_at)}</span> : <span className="text-xs text-slate-400">-</span>),
          },
          {
            key: 'video_duration_sec',
            header: 'duracao',
            className: 'w-[110px]',
            cell: (i) => <span className="text-xs font-mono text-slate-600 dark:text-slate-300">{fmtDuration(i.video_duration_sec)}</span>,
          },
          {
            key: 'video_url',
            header: 'video',
            className: 'w-[120px]',
            cell: (i) =>
              i.video_url ? (
                <a
                  href={i.video_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  <FileVideo className="h-4 w-4" /> <span className="text-xs">Abrir</span> <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-xs text-slate-400">-</span>
              ),
          },
          {
            key: 'actions',
            header: '',
            className: 'w-[140px]',
            cell: (i) => (
              <div className="flex items-center justify-end">
                <Button variant="secondary" size="sm" onClick={() => navigate(`/ingests/${i.id}`)}>
                  Detalhes <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            ),
          },
        ]}
      />

      {isError ? (
        <div className="text-xs text-red-600">{getApiError(error)?.message || 'Falha ao carregar ingests.'}</div>
      ) : null}

      <Modal
        open={createOpen}
        onClose={() => {
          if (!createMutation.isPending) setCreateOpen(false);
        }}
        title="Novo Ingest"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={createMutation.isPending}>
              Cancelar
            </Button>
            <Button onClick={submitCreate} disabled={createMutation.isPending || !cSourceId || !cRawUrl.trim() || isLoadingSources}>
              {createMutation.isPending ? 'Criando...' : 'Criar'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {isLoadingSources ? (
            <div className="text-sm text-slate-500 dark:text-slate-400">Carregando fontes...</div>
          ) : null}

          {!isLoadingSources && (sourcesData?.data || []).length === 0 ? (
            <EmptyState
              title="Nenhuma fonte cadastrada"
              description="Crie uma Source em /sources antes de registrar um ingest."
              icon={HardDrive}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCreateOpen(false);
                    navigate('/sources');
                  }}
                >
                  Ir para Fontes
                </Button>
              }
            />
          ) : (
            <>
              <Select
                label="Source"
                value={cSourceId}
                onChange={(e) => setCSourceId(e.target.value)}
                options={sourceOptions}
              />
              <Input
                label="URL do video"
                value={cRawUrl}
                onChange={(e) => setCRawUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=... ou URL do VOD"
              />
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                O pipeline automatico sera iniciado: download → detectar momentos → gerar clips → pontuar.
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Ingests;
