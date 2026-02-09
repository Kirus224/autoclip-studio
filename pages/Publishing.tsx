import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../apiClient';
import type { Clip, Post, PublishPlatform, PublishingAccount, PublishingAccountCreate } from '../types';
import { useToast } from '../context/ToastContext';
import { DataTable, type SortState } from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { StatusBadge } from '../components/ui/Badge';
import { formatDateTime } from '../utils/datetime';
import {
  Calendar,
  Check,
  ExternalLink,
  Plus,
  Upload,
  Youtube,
  AlertTriangle,
  Clock,
  Music2,
} from 'lucide-react';

type Tab = 'accounts' | 'scheduler' | 'posts';

const platformOptions: { value: PublishPlatform; label: string }[] = [
  { value: 'youtube_shorts', label: 'YouTube Shorts' },
  { value: 'tiktok', label: 'TikTok' },
];

const statusOptions: { value: string; label: string }[] = [
  { value: 'all', label: 'all' },
  { value: 'queued', label: 'queued' },
  { value: 'publishing', label: 'publishing' },
  { value: 'published', label: 'published' },
  { value: 'failed', label: 'failed' },
];

const tabs: { id: Tab; label: string }[] = [
  { id: 'accounts', label: 'Contas' },
  { id: 'scheduler', label: 'Agendador' },
  { id: 'posts', label: 'Posts' },
];

const Publishing: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [sp, setSp] = useSearchParams();

  const [tab, setTab] = useState<Tab>(() => (sp.get('tab') as Tab) || 'accounts');
  useEffect(() => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  }, [tab, setSp]);

  // Accounts
  const { data: accounts, isLoading: isLoadingAccounts } = useQuery({
    queryKey: ['publishing', 'accounts'],
    queryFn: api.publishing.accounts,
  });

  const [accOpen, setAccOpen] = useState(false);
  const [accPlatform, setAccPlatform] = useState<PublishPlatform>('youtube_shorts');
  const [accName, setAccName] = useState('');

  const createAccount = useMutation({
    mutationFn: (payload: PublishingAccountCreate) => api.publishing.createAccount(payload),
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Account registrada' });
      qc.invalidateQueries({ queryKey: ['publishing', 'accounts'] });
      setAccOpen(false);
      setAccName('');
      setAccPlatform('youtube_shorts');
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao registrar account', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  // Scheduler
  const { data: approvedClips, isLoading: isLoadingApproved } = useQuery({
    queryKey: ['clips', 'approved', 'scheduler'],
    queryFn: () => api.clips.list({ status: 'approved', sort: 'updated_at:desc', page: 1, page_size: 50 }),
    enabled: tab === 'scheduler',
  });

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const selectedIds = useMemo(() => Object.keys(selected).filter((id) => selected[id]), [selected]);

  const [pubPlatform, setPubPlatform] = useState<PublishPlatform>('youtube_shorts');
  const [accountId, setAccountId] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');

  const accountOptions = useMemo(() => {
    const list = (accounts || []).filter((a) => a.platform === pubPlatform);
    const opts = list.map((a) => ({ value: a.id, label: `${a.display_name} (${a.status})` }));
    return [{ value: '', label: 'selecione...' }, ...opts];
  }, [accounts, pubPlatform]);

  const rateLimitWarning = selectedIds.length > 10;

  const publishNow = useMutation({
    mutationFn: () => api.publishing.publish({ clip_ids: selectedIds, platforms: [pubPlatform], account_ids: accountId ? [accountId] : [], schedule_mode: 'now' }),
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Publish job criado' });
      qc.invalidateQueries({ queryKey: ['posts'] });
      setSelected({});
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao publicar', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  const schedule = useMutation({
    mutationFn: () => api.publishing.publish({ clip_ids: selectedIds, platforms: [pubPlatform], account_ids: accountId ? [accountId] : [], schedule_mode: 'custom', scheduled_for: scheduledFor }),
    onSuccess: () => {
      pushToast({ kind: 'success', title: 'Job agendado criado' });
      qc.invalidateQueries({ queryKey: ['posts'] });
      setSelected({});
      setScheduledFor('');
    },
    onError: (err) => pushToast({ kind: 'error', title: 'Falha ao agendar', message: getApiError(err)?.message || 'Erro inesperado.' }),
  });

  // Posts
  const [postsPage, setPostsPage] = useState(1);
  const [postsPageSize] = useState(25);
  const [postsPlatform, setPostsPlatform] = useState<string>('all');
  const [postsStatus, setPostsStatus] = useState<string>('all');
  const [postsSort, setPostsSort] = useState<SortState | null>({ key: 'created_at', dir: 'desc' });

  const postsParams = useMemo(() => {
    const sortParam = postsSort ? `${postsSort.key}:${postsSort.dir}` : undefined;
    return {
      page: postsPage,
      page_size: postsPageSize,
      sort: sortParam,
      platform: postsPlatform !== 'all' ? (postsPlatform as PublishPlatform) : undefined,
      status: postsStatus !== 'all' ? (postsStatus as Post['status']) : undefined,
    };
  }, [postsPage, postsPageSize, postsPlatform, postsStatus, postsSort]);

  const { data: posts, isLoading: isLoadingPosts } = useQuery({
    queryKey: ['posts', postsParams],
    queryFn: () => api.publishing.posts(postsParams),
    enabled: tab === 'posts',
  });

  const postsRows = posts?.data || [];
  const postsPagination = posts?.pagination;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">Publicacao</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Contas, agendador e historico de posts.</p>
      </div>

      <div className="flex items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 px-3 rounded-[6px] border text-sm font-semibold transition-colors ${
              tab === t.id
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-white/5'
            }`}
            aria-pressed={tab === t.id}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'accounts' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Contas</div>
            <Button onClick={() => setAccOpen(true)}>
              <Plus className="h-4 w-4" /> Conectar (metadata)
            </Button>
          </div>

          {isLoadingAccounts ? (
            <div className="text-sm text-slate-500 dark:text-slate-400">Carregando accounts...</div>
          ) : (accounts || []).length === 0 ? (
            <EmptyState title="Sem accounts" description="Cadastre metadados de contas conectadas (sem tokens no frontend)." icon={Upload} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(accounts || []).map((a: PublishingAccount) => (
                <div key={a.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`h-9 w-9 rounded-[6px] border flex items-center justify-center ${a.platform === 'youtube_shorts' ? 'bg-red-50 border-red-200 text-red-600 dark:bg-red-950/20 dark:border-red-900/40 dark:text-red-200' : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-950/20 dark:border-slate-900/40 dark:text-slate-200'}`}>
                        {a.platform === 'youtube_shorts' ? <Youtube className="h-5 w-5" /> : <Music2 className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">{a.display_name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{a.platform}</div>
                      </div>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                  <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono break-all">{a.id}</div>
                </div>
              ))}
            </div>
          )}

          <Modal
            open={accOpen}
            onClose={() => setAccOpen(false)}
            title="Registrar account (metadata)"
            footer={
              <div className="flex items-center justify-end gap-2">
                <Button variant="secondary" onClick={() => setAccOpen(false)} disabled={createAccount.isPending}>
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    const payload: PublishingAccountCreate = { platform: accPlatform, display_name: accName.trim() };
                    if (!payload.display_name) {
                      pushToast({ kind: 'error', title: 'Informe display_name' });
                      return;
                    }
                    createAccount.mutate(payload);
                  }}
                  disabled={createAccount.isPending}
                >
                  {createAccount.isPending ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            }
          >
            <div className="space-y-4">
              <Select label="Plataforma" value={accPlatform} onChange={(e) => setAccPlatform(e.target.value as PublishPlatform)} options={platformOptions} />
              <Input label="Nome de exibicao" value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="Canal Oficial" />
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Sem tokens aqui. O backend controla OAuth/tokens e o frontend apenas dispara jobs e mostra status.
              </div>
            </div>
          </Modal>
        </div>
      ) : null}

      {tab === 'scheduler' ? (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Select
                label="Plataforma"
                value={pubPlatform}
                onChange={(e) => {
                  setPubPlatform(e.target.value as PublishPlatform);
                  setAccountId('');
                }}
                options={platformOptions}
              />
              <Select label="Conta" value={accountId} onChange={(e) => setAccountId(e.target.value)} options={accountOptions} />
              <Input
                label="scheduled_for (ISO, opcional)"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                placeholder="2026-02-08T13:00:00-03:00"
                hint="Se vazio, use Publicar agora."
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Clips aprovados</div>
              <div className="flex items-center gap-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">Selecionados: {selectedIds.length}</div>
                {rateLimitWarning ? (
                  <div className="inline-flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-[6px] px-2 py-1 dark:bg-amber-950/30 dark:text-amber-200 dark:border-amber-900/40">
                    <AlertTriangle className="h-4 w-4" /> Possivel rate-limit
                  </div>
                ) : null}
                <Button
                  variant="secondary"
                  onClick={() => publishNow.mutate()}
                  disabled={!accountId || selectedIds.length === 0 || publishNow.isPending || schedule.isPending}
                >
                  <Upload className="h-4 w-4" /> {publishNow.isPending ? 'Enviando...' : 'Publicar agora'}
                </Button>
                <Button
                  onClick={() => schedule.mutate()}
                  disabled={!accountId || selectedIds.length === 0 || !scheduledFor || publishNow.isPending || schedule.isPending}
                >
                  <Calendar className="h-4 w-4" /> {schedule.isPending ? 'Agendando...' : 'Agendar'}
                </Button>
              </div>
            </div>
          </div>

          <DataTable<Clip>
            data={approvedClips?.data || []}
            rowKey={(c) => c.id}
            loading={isLoadingApproved}
            empty={<EmptyState title="Sem clips aprovados" description="Aprove clips em /review ou /clips antes de publicar." icon={Check} />}
            columns={[
              {
                key: 'sel',
                header: '',
                className: 'w-[52px]',
                cell: (c) => (
                  <input
                    type="checkbox"
                    checked={!!selected[c.id]}
                    onChange={(e) => setSelected((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                    className="h-4 w-4 accent-blue-600"
                    aria-label="Selecionar clip"
                  />
                ),
              },
              {
                key: 'title',
                header: 'clip',
                cell: (c) => (
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">{c.title || 'Clip'}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">{c.id}</div>
                  </div>
                ),
              },
              {
                key: 'score',
                header: 'score',
                className: 'w-[110px]',
                cell: (c) => <span className="text-sm font-semibold">{(c.score * 100).toFixed(0)}</span>,
              },
              {
                key: 'duration_sec',
                header: 'dur',
                className: 'w-[90px]',
                cell: (c) => <span className="text-xs font-mono">{Math.round(c.duration_sec)}s</span>,
              },
              {
                key: 'updated_at',
                header: 'updated',
                className: 'w-[170px]',
                cell: (c) => <span className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(c.updated_at)}</span>,
              },
            ]}
          />

          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Observacao: rate-limit e regras de janela de publicacao devem ser validadas no backend. Aqui mostramos apenas um aviso quando a selecao passa de 10.
          </div>
        </div>
      ) : null}

      {tab === 'posts' ? (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Select
                label="Platform"
                value={postsPlatform}
                onChange={(e) => {
                  setPostsPage(1);
                  setPostsPlatform(e.target.value);
                }}
                options={[{ value: 'all', label: 'all' }, ...platformOptions]}
              />
              <Select
                label="Status"
                value={postsStatus}
                onChange={(e) => {
                  setPostsPage(1);
                  setPostsStatus(e.target.value);
                }}
                options={statusOptions}
              />
              <div className="flex items-end">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Use o agendador para criar jobs. A tabela abaixo mostra status e links.
                </div>
              </div>
            </div>
          </div>

          <DataTable<Post>
            data={postsRows}
            rowKey={(p) => p.id}
            loading={isLoadingPosts}
            sort={postsSort}
            onSortChange={setPostsSort}
            page={postsPagination?.page}
            pageSize={postsPagination?.page_size}
            total={postsPagination?.total}
            onPageChange={setPostsPage}
            empty={<EmptyState title="Sem posts" description="Sem historico ainda." icon={Clock} />}
            columns={[
              {
                key: 'platform',
                header: 'platform',
                className: 'w-[140px]',
                cell: (p) => (
                  <div className="flex items-center gap-2">
                    {p.platform === 'youtube_shorts' ? <Youtube className="h-4 w-4 text-red-500" /> : <Music2 className="h-4 w-4 text-slate-500" />}
                    <span className="text-sm font-medium">{p.platform}</span>
                  </div>
                ),
              },
              {
                key: 'clip_id',
                header: 'clip',
                cell: (p) => <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{p.clip_id}</span>,
              },
              {
                key: 'status',
                header: 'status',
                className: 'w-[140px]',
                cell: (p) => <StatusBadge status={p.status} />,
              },
              {
                key: 'published_at',
                header: 'published',
                className: 'w-[170px]',
                cell: (p) => (p.published_at ? <span className="text-xs">{formatDateTime(p.published_at)}</span> : <span className="text-xs text-slate-400">-</span>),
              },
              {
                key: 'external_url',
                header: 'link',
                className: 'w-[120px]',
                cell: (p) =>
                  p.external_url ? (
                    <a href={p.external_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                      Abrir <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">-</span>
                  ),
              },
            ]}
          />
        </div>
      ) : null}
    </div>
  );
};

export default Publishing;
