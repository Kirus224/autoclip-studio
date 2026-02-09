import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../apiClient';
import { useAppShell } from '../context/AppShellContext';
import type { ClipMetric, PublishPlatform } from '../types';
import { DataTable, type SortState } from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import { Select } from '../components/ui/Select';
import { formatDateTime } from '../utils/datetime';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { BarChart2, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';

const platformOptions: { value: string; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'youtube_shorts', label: 'YouTube Shorts' },
  { value: 'tiktok', label: 'TikTok' },
];

const Analytics: React.FC = () => {
  const { range } = useAppShell();

  const { data: overview, isLoading: isLoadingOverview } = useQuery({
    queryKey: ['analytics', 'overview', range],
    queryFn: () => api.analytics.overview({ range }),
  });

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [platform, setPlatform] = useState<string>('all');
  const [sort, setSort] = useState<SortState | null>({ key: 'views_24h', dir: 'desc' });

  const tableParams = useMemo(() => {
    const sortParam = sort ? `${sort.key}:${sort.dir}` : undefined;
    return {
      page,
      page_size: pageSize,
      sort: sortParam,
      platform: platform !== 'all' ? (platform as PublishPlatform) : undefined,
    };
  }, [page, pageSize, platform, sort]);

  const { data: metrics, isLoading: isLoadingMetrics } = useQuery({
    queryKey: ['analytics', 'clips', tableParams],
    queryFn: () => api.analytics.clips(tableParams),
  });

  const rows = metrics?.data || [];
  const pagination = metrics?.pagination;

  const timeseries = overview?.timeseries || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">Analytics</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Graficos e tabela de metricas (via API).</p>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Range</div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">{range}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4 h-[360px]">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Visualizacoes (timeseries)</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">/analytics/overview</div>
          </div>

          {isLoadingOverview ? (
            <div className="h-[300px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">Carregando...</div>
          ) : timeseries.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center">
              <EmptyState title="Sem dados" description="A API nao retornou timeseries." icon={TrendingUp} />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={timeseries} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} dy={10} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} dx={-10} />
                <Tooltip
                  contentStyle={{ borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  cursor={{ fill: '#f1f5f9' }}
                />
                <Line type="monotone" dataKey="views" stroke="#2563eb" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="retention" stroke="#16a34a" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] p-4">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Totais</div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{isLoadingOverview ? 'Carregando...' : 'Atual'} </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">views</div>
              <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">{(overview?.totals.views ?? 0).toLocaleString('pt-BR')}</div>
            </div>
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">shares</div>
              <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">{(overview?.totals.shares ?? 0).toLocaleString('pt-BR')}</div>
            </div>
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">likes</div>
              <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">{(overview?.totals.likes ?? 0).toLocaleString('pt-BR')}</div>
            </div>
            <div className="rounded-[6px] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">comments</div>
              <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">{(overview?.totals.comments ?? 0).toLocaleString('pt-BR')}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">Tabela por clip</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">/analytics/clips</div>
        </div>
        <div className="w-[220px]">
          <Select label="Platform" value={platform} onChange={(e) => setPlatform(e.target.value)} options={platformOptions} />
        </div>
      </div>

      <DataTable<ClipMetric>
        data={rows}
        rowKey={(r) => `${r.clip_id}_${r.platform}`}
        loading={isLoadingMetrics}
        sort={sort}
        onSortChange={setSort}
        page={pagination?.page}
        pageSize={pagination?.page_size}
        total={pagination?.total}
        onPageChange={setPage}
        empty={<EmptyState title="Sem metricas" description="Sem dados para exibir." icon={BarChart2} />}
        columns={[
          {
            key: 'clip_id',
            header: 'clip_id',
            cell: (r) => (
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{r.clip_id}</span>
                <Link to={`/clips/${r.clip_id}`}>
                  <Button variant="ghost" size="sm">Abrir</Button>
                </Link>
              </div>
            ),
          },
          { key: 'platform', header: 'platform', className: 'w-[120px]', cell: (r) => <span className="text-sm font-medium">{r.platform}</span> },
          { key: 'views_1h', header: 'views_1h', sortable: true, className: 'w-[110px]', cell: (r) => <span className="text-sm">{(r.views_1h ?? 0).toLocaleString('pt-BR')}</span> },
          { key: 'views_24h', header: 'views_24h', sortable: true, className: 'w-[110px]', cell: (r) => <span className="text-sm">{(r.views_24h ?? 0).toLocaleString('pt-BR')}</span> },
          { key: 'views_7d', header: 'views_7d', sortable: true, className: 'w-[110px]', cell: (r) => <span className="text-sm">{(r.views_7d ?? 0).toLocaleString('pt-BR')}</span> },
          {
            key: 'retention',
            header: 'retention',
            sortable: true,
            className: 'w-[120px]',
            cell: (r) => <span className="text-sm">{typeof r.retention === 'number' ? r.retention.toFixed(2) : '-'}</span>,
          },
          {
            key: 'ctr',
            header: 'ctr',
            sortable: true,
            className: 'w-[90px]',
            cell: (r) => <span className="text-sm">{typeof r.ctr === 'number' ? r.ctr.toFixed(2) : '-'}</span>,
          },
          {
            key: 'published_at',
            header: 'published_at',
            className: 'w-[170px]',
            cell: (r) => (r.published_at ? <span className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(r.published_at)}</span> : <span className="text-xs text-slate-400">-</span>),
          },
        ]}
      />

      <div className="text-[11px] text-slate-500 dark:text-slate-400">
        Nota: score original nao existe no schema de ClipMetric. Para exibir, o backend precisaria retornar score no /analytics/clips ou fornecer join.
      </div>
    </div>
  );
};

export default Analytics;
