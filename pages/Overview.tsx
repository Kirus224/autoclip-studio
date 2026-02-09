import React, { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../apiClient';
import { useAppShell } from '../context/AppShellContext';
import { mediaUrl } from '../apiClient';
import { Button } from '../components/ui/Button';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Calendar,
  Cpu,
  Download,
  Eye,
  Heart,
  Loader2,
  MoreVertical,
  Play,
  Power,
  Share2,
  TrendingUp,
} from 'lucide-react';

/* ── SVG Platform Logos ── */
const YouTubeLogo = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.015 3.015 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FF0000"/>
  </svg>
);

const TikTokLogo = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.51a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.19 8.19 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z"/>
  </svg>
);

/* ── helpers ── */
const fmtK = (n: number) => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace('.0', '') + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace('.0', '') + 'K';
  return String(n);
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}`;
};

const platformLabel: Record<string, string> = {
  tiktok: 'TikTok',
  youtube_shorts: 'Shorts',
  instagram_reels: 'Reels',
  clips: 'Clips',
};

const PlatformBadge = ({ platform }: { platform: string }) => {
  const p = platform?.toLowerCase() || '';
  if (p === 'tiktok' || p.includes('tiktok')) return (
    <div className="flex items-center gap-2">
      <TikTokLogo className="h-5 w-5" />
      <span className="text-sm font-medium text-white">TikTok</span>
    </div>
  );
  if (p === 'youtube_shorts' || p.includes('youtube') || p.includes('shorts')) return (
    <div className="flex items-center gap-2">
      <YouTubeLogo className="h-5 w-5" />
      <span className="text-sm font-medium text-white">Shorts</span>
    </div>
  );
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-slate-300">{platformLabel[platform] || platform}</span>
    </div>
  );
};

/* ── Stat card with gradient icon ── */
const StatCard = ({
  label,
  value,
  change,
  prev,
  gradient,
  icon: Icon,
}: {
  label: string;
  value: string;
  change?: number;
  prev?: string;
  gradient: string;
  icon: any;
}) => {
  const isPositive = (change ?? 0) >= 0;
  return (
    <div className="bg-slate-900/60 backdrop-blur border border-slate-700/50 rounded-xl p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-400 mb-1">{label}</div>
        <div className="text-2xl font-bold text-white tracking-tight">{value}</div>
        {change !== undefined && (
          <div className="flex items-center gap-2 mt-2">
            <span className={`text-xs font-semibold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
              {isPositive ? '↑' : '↓'}{Math.abs(change)}%
            </span>
            {prev && <span className="text-[11px] text-slate-500">vs. {prev} mês anterior</span>}
          </div>
        )}
      </div>
      <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${gradient}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
    </div>
  );
};

/* ── Status translations ── */
const statusMap: Record<string, { label: string; color: string; bg: string; border: string; dot: string }> = {
  rendered:   { label: 'Renderizado',  color: 'text-cyan-300',    bg: 'bg-cyan-500/15',    border: 'border-cyan-500/25',    dot: 'bg-cyan-400' },
  candidate:  { label: 'Candidato',    color: 'text-slate-300',   bg: 'bg-slate-500/15',   border: 'border-slate-500/25',   dot: 'bg-slate-400' },
  approved:   { label: 'Aprovado',     color: 'text-blue-300',    bg: 'bg-blue-500/15',    border: 'border-blue-500/25',    dot: 'bg-blue-400' },
  published:  { label: 'Publicado',    color: 'text-emerald-300', bg: 'bg-emerald-500/15', border: 'border-emerald-500/25', dot: 'bg-emerald-400' },
  viral:      { label: 'Viralizando',  color: 'text-amber-300',   bg: 'bg-amber-500/15',   border: 'border-amber-500/25',   dot: 'bg-amber-400' },
  rejected:   { label: 'Rejeitado',    color: 'text-red-300',     bg: 'bg-red-500/15',     border: 'border-red-500/25',     dot: 'bg-red-400' },
  failed:     { label: 'Falhou',       color: 'text-red-300',     bg: 'bg-red-500/15',     border: 'border-red-500/25',     dot: 'bg-red-400' },
  queued:     { label: 'Na fila',      color: 'text-yellow-300',  bg: 'bg-yellow-500/15',  border: 'border-yellow-500/25',  dot: 'bg-yellow-400' },
  processing: { label: 'Processando',  color: 'text-violet-300',  bg: 'bg-violet-500/15',  border: 'border-violet-500/25',  dot: 'bg-violet-400' },
};

const ClipStatusBadge = ({ status }: { status: string }) => {
  const key = status.toLowerCase();
  const s = statusMap[key] || { label: status, color: 'text-slate-300', bg: 'bg-slate-500/15', border: 'border-slate-500/25', dot: 'bg-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold ${s.bg} ${s.color} border ${s.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`}></span>
      {s.label}
    </span>
  );
};

/* ── Main Overview ── */
const Overview: React.FC = () => {
  const { range, setRange } = useAppShell();
  const qc = useQueryClient();

  const { data: analytics, isLoading: isLoadingAnalytics } = useQuery({
    queryKey: ['analytics', 'overview', range],
    queryFn: () => api.analytics.overview({ range }),
  });

  const { data: clipsResp } = useQuery({
    queryKey: ['clips', 'overview'],
    queryFn: () => api.clips.list({ page: 1, page_size: 200, sort: 'updated_at:desc' }),
  });

  const { data: postsResp } = useQuery({
    queryKey: ['posts', 'overview'],
    queryFn: () => api.publishing.posts({ page: 1, page_size: 200, sort: 'created_at:desc' }),
  });

  const { data: pipelineStatus } = useQuery({
    queryKey: ['pipeline', 'status'],
    queryFn: () => api.pipeline.status(),
    refetchInterval: 5000,
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.settings.get(),
  });

  const { data: sourcesResp } = useQuery({
    queryKey: ['sources', 'active'],
    queryFn: () => api.sources.list({ page: 1, page_size: 200, active: true }),
  });

  const activeSources = sourcesResp?.data || [];
  const clips = clipsResp?.data || [];
  const posts = postsResp?.data || [];
  const totals = analytics?.totals;
  const timeseries = analytics?.timeseries || [];
  const topClips = analytics?.top_clips || [];

  const toggleAutoPipeline = useMutation({
    mutationFn: async () => {
      const current = settings?.auto_pipeline_enabled ?? false;
      return api.settings.update({ auto_pipeline_enabled: !current });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  });

  const runAllNow = useMutation({
    mutationFn: async () => {
      const results = [];
      for (const s of activeSources) {
        const job = await api.pipeline.runFull(s.id);
        results.push(job);
      }
      return results;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['jobs'] }); },
  });

  /* engagement by platform — real data only */
  const platformData = useMemo(() => {
    let tiktokCount = 0;
    let shortsCount = 0;
    for (const p of posts) {
      const plat = (p.platform || '').toLowerCase();
      if (plat.includes('tiktok')) tiktokCount++;
      else shortsCount++;
    }
    return [
      { name: 'TikTok',  value: tiktokCount, key: 'tiktok' },
      { name: 'Shorts',  value: shortsCount, key: 'shorts' },
    ];
  }, [posts]);

  /* enrich top clips with clip data */
  const topClipsEnriched = useMemo(() => {
    return topClips.map(tc => {
      const clip = clips.find(c => c.id === tc.clip_id);
      const post = posts.find(p => p.clip_id === tc.clip_id);
      return {
        ...tc,
        thumb_url: clip?.thumb_url,
        created_at: clip?.created_at,
        status: post?.status || clip?.status || '',
        retention: clip?.score ? Math.round(clip.score) : undefined,
      };
    });
  }, [topClips, clips, posts]);

  const rangeLabel = range === '90d' ? 'Últimos 90 dias' : range === '30d' ? 'Últimos 30 dias' : 'Últimos 7 dias';

  return (
    <div className="space-y-6 animate-fade-in">

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Painel de Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">
            Visão geral do desempenho dos seus clipes e automações nos últimos {range === '90d' ? '90' : range === '30d' ? '30' : '7'} dias.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-sm text-slate-200 transition-colors"
            onClick={() => {
              const next = range === '7d' ? '30d' : range === '30d' ? '90d' : '7d';
              setRange(next as any);
            }}
          >
            <Calendar className="h-4 w-4 text-slate-400" />
            {rangeLabel}
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 rounded-lg text-sm font-semibold text-white transition-colors shadow-lg shadow-red-500/20">
            <Download className="h-4 w-4" />
            Exportar Relatório
          </button>
        </div>
      </div>

      {/* ── Pipeline Control Panel ── */}
      <div className="bg-gradient-to-r from-blue-600/10 to-violet-600/10 border border-blue-500/20 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Cpu className="h-5 w-5 text-blue-400" />
              <h2 className="text-sm font-semibold text-white">Pipeline Automático</h2>
              {pipelineStatus?.auto_pipeline ? (
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30">ATIVO</span>
              ) : (
                <span className="text-[10px] font-bold text-slate-400 bg-slate-700 px-2 py-0.5 rounded-full">INATIVO</span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {pipelineStatus ? `${pipelineStatus.active_jobs} rodando | ${pipelineStatus.queued_jobs} na fila` : 'Carregando...'} — {activeSources.length} fontes ativas
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Button
              variant={settings?.auto_pipeline_enabled ? 'danger' : 'primary'}
              size="sm"
              onClick={() => toggleAutoPipeline.mutate()}
              disabled={toggleAutoPipeline.isPending}
            >
              <Power className="h-4 w-4" />
              {settings?.auto_pipeline_enabled ? 'Desativar Auto' : 'Ativar Auto'}
            </Button>
            <Button
              size="sm"
              onClick={() => runAllNow.mutate()}
              disabled={runAllNow.isPending || activeSources.length === 0}
            >
              {runAllNow.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Rodar Tudo Agora ({activeSources.length})
            </Button>
          </div>
        </div>
      </div>

      {/* ── 4 Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total de Visualizações"
          value={fmtK(totals?.views ?? 0)}
          gradient="bg-gradient-to-br from-blue-500 to-cyan-400"
          icon={Eye}
        />
        <StatCard
          label="Curtidas"
          value={fmtK(totals?.likes ?? 0)}
          gradient="bg-gradient-to-br from-pink-500 to-rose-400"
          icon={Heart}
        />
        <StatCard
          label="Compartilhamentos"
          value={fmtK(totals?.shares ?? 0)}
          gradient="bg-gradient-to-br from-red-500 to-orange-400"
          icon={Share2}
        />
        <StatCard
          label="Clipes Gerados"
          value={String(totals?.clips_generated ?? 0)}
          gradient="bg-gradient-to-br from-violet-500 to-purple-400"
          icon={TrendingUp}
        />
      </div>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Area chart: Desempenho ao Longo do Tempo */}
        <div className="xl:col-span-2 bg-slate-900/60 backdrop-blur border border-slate-700/50 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Desempenho ao Longo do Tempo</h2>
              <p className="text-xs text-slate-400 mt-0.5">Evolução diária de visualizações</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-500"></span>
              <span className="text-xs text-slate-400">Visualizações</span>
            </div>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeseries} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={fmtDate}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={fmtK}
                />
                <Tooltip
                  cursor={{ stroke: '#475569', strokeWidth: 1 }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
                        <div className="text-slate-400 text-xs">{fmtDate(label as string)}</div>
                        <div className="text-white text-sm font-semibold mt-0.5">{fmtK(payload[0].value as number)} visualizações</div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#colorViews)"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, fill: '#3b82f6', stroke: '#fff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar chart: Engajamento por Plataforma */}
        <div className="bg-slate-900/60 backdrop-blur border border-slate-700/50 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-white">Engajamento por Plataforma</h2>
            <p className="text-xs text-slate-400 mt-0.5">Distribuição total de interações</p>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }} barGap={20}>
                <defs>
                  <linearGradient id="gradTiktok" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="50%" stopColor="#ec4899" />
                    <stop offset="100%" stopColor="#ef4444" />
                  </linearGradient>
                  <linearGradient id="gradShorts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#dc2626" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 500 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
                        <div className="text-white text-sm font-semibold">{d.name}</div>
                        <div className="text-slate-300 text-xs mt-0.5">Clipes: <span className="text-white font-semibold">{d.value}</span></div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={60}>
                  {platformData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.key === 'tiktok' ? 'url(#gradTiktok)' : 'url(#gradShorts)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── Top Videos Table ── */}
      <div className="bg-slate-900/60 backdrop-blur border border-slate-700/50 rounded-xl overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-700/50">
          <h2 className="text-base font-bold text-white">Vídeos com Melhor Desempenho</h2>
          <a href="#/clips" className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors">Ver Todos</a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-5 py-3">Vídeo</th>
                <th className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-5 py-3">Plataforma</th>
                <th className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-5 py-3">Visualizações</th>
                <th className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-5 py-3">Retenção</th>
                <th className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-5 py-3">Status</th>
                <th className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-5 py-3">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/30">
              {topClipsEnriched.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">Nenhum clipe com dados de analytics ainda.</td></tr>
              )}
              {topClipsEnriched.map((tc) => (
                <tr key={tc.clip_id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-8 rounded bg-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                        {tc.thumb_url ? (
                          <img src={mediaUrl(tc.thumb_url)} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Play className="h-3 w-3 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <a href={`#/clips/${tc.clip_id}`} className="text-sm font-medium text-white hover:text-blue-400 transition-colors truncate block">{tc.title}</a>
                        {tc.created_at && (
                          <span className="text-[11px] text-slate-500">
                            Publicado em {new Date(tc.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <PlatformBadge platform={tc.platform} />
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className="text-sm font-semibold text-white">{fmtK(tc.views)}</span>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className="text-sm font-semibold text-emerald-400">{tc.retention ?? tc.engagement_rate}%</span>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <ClipStatusBadge status={tc.status || 'Publicado'} />
                  </td>
                  <td className="px-5 py-3 text-center">
                    <button className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Overview;
