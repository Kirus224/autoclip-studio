import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError, mediaUrl } from '../apiClient';
import type { SourcePlatform, Source, SourceCreate } from '../types';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/datetime';
import Modal from '../components/ui/Modal';
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Edit2,
  ExternalLink,
  Filter,
  Flame,
  Globe2,
  Play,
  PlugZap,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Shield,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';

/* ═══════════════════════════════════════════════ */
/*  Custom SVG Icons (replacing emojis)            */
/* ═══════════════════════════════════════════════ */
const IconFire = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill={color}>
    <path d="M12 23c-4.97 0-9-3.58-9-8 0-2.52 1.17-5.24 3.47-8.07a.75.75 0 0 1 1.2.13c.51.92.99 1.54 1.58 2.04.64-.76 1.14-1.64 1.6-2.79a.75.75 0 0 1 1.3-.2C14.42 9.13 17 12.58 17 16c0 .7-.1 1.37-.29 2a4.5 4.5 0 0 0 1.29-3.15c0-.51-.06-.99-.17-1.45a.75.75 0 0 1 1.13-.78C20.23 13.81 21 15.29 21 17c0 3.31-4.03 6-9 6z"/>
  </svg>
);

const IconCrosshair = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="8"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/>
    <line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="2" fill={color} stroke="none"/>
  </svg>
);

const IconSwords = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/>
    <line x1="19" y1="21" x2="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" y1="14" x2="9" y2="18"/>
    <line x1="7" y1="17" x2="4" y2="20"/><line x1="3" y1="19" x2="5" y2="21"/>
  </svg>
);

const IconCompass = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill={color}/>
  </svg>
);

const IconSoccerBall = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="1.5">
    <circle cx="12" cy="12" r="10"/><path d="M12 2c-3 5-3 15 0 20M12 2c3 5 3 15 0 20M2 12h20M4 6c3 2 10 2 16 0M4 18c3-2 10-2 16 0"/>
  </svg>
);

const IconGhost = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill={color}>
    <path d="M12 2a9 9 0 0 0-9 9v11l3-3 3 3 3-3 3 3 3-3 3 3V11a9 9 0 0 0-9-9zm-3 10a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>
  </svg>
);

const IconClapperboard = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8H4z" fill={color} fillOpacity="0.2"/>
    <path d="M4 11V6a2 2 0 0 1 2-2h3l2 3h4l2-3h1a2 2 0 0 1 2 2v5"/>
    <line x1="4" y1="11" x2="20" y2="11"/>
  </svg>
);

const IconChart = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
  </svg>
);

const IconGamepad = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/>
    <line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/>
    <rect x="2" y="6" width="20" height="12" rx="2"/>
  </svg>
);

const IconLaugh = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>
  </svg>
);

const IconCamera = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
    <circle cx="12" cy="13" r="4"/>
  </svg>
);

const IconMessageCircle = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill={color} fillOpacity="0.2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
  </svg>
);

const IconDice = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="3" fill={color} fillOpacity="0.2"/>
    <circle cx="8" cy="8" r="1" fill={color}/><circle cx="16" cy="8" r="1" fill={color}/>
    <circle cx="12" cy="12" r="1" fill={color}/>
    <circle cx="8" cy="16" r="1" fill={color}/><circle cx="16" cy="16" r="1" fill={color}/>
  </svg>
);

const IconHandshake = ({ className = 'w-4 h-4', color = 'currentColor' }: { className?: string; color?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m11 17 2 2a1 1 0 0 0 1.4-.1l1.5-1.8a1 1 0 0 0-.1-1.3L14 14"/>
    <path d="m13 7 2-2a1 1 0 0 1 1.4.1l1.5 1.8a1 1 0 0 1-.1 1.3L16 10"/>
    <path d="M6 17a4 4 0 0 1-1.9-3.3l0-.8a4 4 0 0 1 .8-2.4l4.2-5.6a1 1 0 0 1 1.6 0l2.2 2.9"/>
    <path d="M18 7a4 4 0 0 1 1.9 3.3l0 .8a4 4 0 0 1-.8 2.4l-4.2 5.6a1 1 0 0 1-1.6 0L11 16"/>
  </svg>
);

/* ═══════════════════════════════════════════════ */
/*  SVG Platform Logos                             */
/* ═══════════════════════════════════════════════ */
const YouTubeLogo = ({ className = 'h-6 w-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.015 3.015 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FF0000"/>
  </svg>
);

const TwitchLogo = ({ className = 'h-6 w-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" fill="#9146FF"/>
  </svg>
);

const KickLogo = ({ className = 'h-6 w-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <rect width="24" height="24" rx="4" fill="#53FC18" fillOpacity="0.15"/>
    <path d="M7 5h3v4.5l3-4.5h3.5L12.5 11l4 8H13l-3-6v6H7V5z" fill="#53FC18"/>
  </svg>
);

const PlatformLogo = ({ platform, className }: { platform: SourcePlatform; className?: string }) => {
  if (platform === 'youtube') return <YouTubeLogo className={className} />;
  if (platform === 'twitch') return <TwitchLogo className={className} />;
  if (platform === 'kick') return <KickLogo className={className} />;
  return <Globe2 className={className || 'h-6 w-6 text-slate-400'} />;
};

const platformColors: Record<string, { border: string; accent: string; label: string; bg: string }> = {
  youtube: { border: 'border-red-500/30', accent: 'text-red-400', label: 'YouTube', bg: 'bg-red-500/10' },
  twitch:  { border: 'border-purple-500/30', accent: 'text-purple-400', label: 'Twitch', bg: 'bg-purple-500/10' },
  kick:    { border: 'border-emerald-500/30', accent: 'text-emerald-400', label: 'Kick', bg: 'bg-emerald-500/10' },
  other:   { border: 'border-slate-500/30', accent: 'text-slate-400', label: 'Outro', bg: 'bg-slate-500/10' },
};

/* ═══════════════════════════════════════════════ */
/*  SVG Spinner                                    */
/* ═══════════════════════════════════════════════ */
const Spinner = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 50 50" fill="none" shapeRendering="geometricPrecision">
    <circle cx="25" cy="25" r="20" stroke="currentColor" strokeWidth="4" opacity="0.15" />
    <circle cx="25" cy="25" r="20" stroke="currentColor" strokeWidth="4" strokeDasharray="80 50" strokeLinecap="round">
      <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="0.8s" repeatCount="indefinite" />
    </circle>
  </svg>
);

const avatarDataUrl = (label: string) => {
  const t = String(label || '?').trim().replace(/\s+/g, ' ').slice(0, 2).toUpperCase() || '?';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">` +
    `<defs>` +
    `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#db2777"/>` +
    `</linearGradient>` +
    `</defs>` +
    `<rect width="80" height="80" rx="40" fill="url(#g)"/>` +
    `<text x="40" y="46" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial" font-size="28" font-weight="800" fill="#fff">${t}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/* ═══════════════════════════════════════════════ */
/*  Quick Action Card                              */
/* ═══════════════════════════════════════════════ */
const QuickAction = ({ icon: Icon, label, description, gradient, onClick, disabled, loading }: {
  icon: any; label: string; description: string; gradient: string;
  onClick: () => void; disabled?: boolean; loading?: boolean;
}) => (
  <button
    onClick={onClick}
    disabled={disabled || loading}
    className={`group relative flex items-center gap-4 p-5 rounded-xl border border-slate-700/40 hover:border-slate-600/60 bg-slate-900/60 backdrop-blur transition-all duration-200 hover:shadow-lg hover:shadow-black/20 disabled:opacity-40 disabled:cursor-not-allowed text-left w-full`}
  >
    <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 shadow-lg ${gradient}`}>
      {loading ? <Spinner className="h-6 w-6 text-white" /> : <Icon className="h-6 w-6 text-white" />}
    </div>
    <div className="min-w-0 flex-1">
      <div className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">{label}</div>
      <div className="text-[11px] text-slate-400 mt-0.5">{description}</div>
    </div>
    <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-slate-400 transition-colors shrink-0" />
  </button>
);

/* ═══════════════════════════════════════════════ */
/*  Source Card (padronizado, altura fixa)         */
/* ═══════════════════════════════════════════════ */
const SourceCard: React.FC<{
  source: Source;
  onEdit: (s: Source) => void;
  onDelete: (s: Source) => void;
  onToggle: (s: Source) => void;
  onTest: (s: Source) => void;
  onPipeline: (s: Source) => void;
  isPipelinePending: boolean;
}> = ({ source, onEdit, onDelete, onToggle, onTest, onPipeline, isPipelinePending }) => {
  const s = source;
  const pc = platformColors[s.platform] || platformColors.other;

  return (
    <div className={`group flex flex-col bg-slate-900/60 backdrop-blur border ${pc.border} rounded-xl overflow-hidden transition-all duration-200 hover:border-slate-500/40 hover:shadow-lg hover:shadow-black/20`}>
      {/* main content  — flex-1 to fill evenly */}
      <div className="flex-1 p-4">
        <div className="flex items-center gap-3">
          <div className={`h-10 w-10 rounded-lg ${pc.bg} border ${pc.border} flex items-center justify-center shrink-0`}>
            <PlatformLogo platform={s.platform} className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white truncate">{s.name}</span>
              <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                s.active
                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
                  : 'text-slate-500 bg-slate-800 border-slate-700'
              }`}>
                <span className={`w-1 h-1 rounded-full ${s.active ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                {s.active ? 'Ativo' : 'Off'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`text-[11px] font-medium ${pc.accent}`}>{pc.label}</span>
              <span className="text-slate-700 text-[11px]">·</span>
              <span className="text-[11px] text-slate-500 font-mono truncate">{s.platform_id}</span>
            </div>
          </div>
        </div>
        {/* meta row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3">
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
            <Globe2 className="h-3 w-3" /> {s.language || 'pt-BR'}
          </span>
          {s.auto_ingest && (
            <span className="inline-flex items-center gap-1 text-[10px] text-violet-400">
              <Bot className="h-3 w-3" /> Auto-ingest
            </span>
          )}
          {s.tags && s.tags.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
              <Tag className="h-3 w-3" /> {s.tags.join(', ')}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-600">
            <Clock className="h-3 w-3" /> {formatDateTime(s.updated_at)}
          </span>
        </div>
      </div>
      {/* actions — always at bottom */}
      <div className="px-4 py-2.5 bg-slate-800/40 border-t border-slate-700/30 flex items-center justify-between">
        <button
          onClick={() => onPipeline(s)}
          disabled={isPipelinePending || !s.active}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-gradient-to-r from-blue-500 to-violet-500 hover:from-blue-600 hover:to-violet-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow shadow-blue-500/20"
        >
          {isPipelinePending ? <Spinner className="h-3 w-3 text-white" /> : <Play className="h-3 w-3" />}
          Gerar
        </button>
        <div className="flex items-center gap-0.5">
          {[
            { icon: PlugZap, title: 'Testar', onClick: () => onTest(s), cls: 'text-slate-500 hover:text-white hover:bg-slate-700/60' },
            { icon: Power, title: s.active ? 'Desativar' : 'Ativar', onClick: () => onToggle(s), cls: s.active ? 'text-emerald-500 hover:text-emerald-300 hover:bg-emerald-500/10' : 'text-slate-500 hover:text-white hover:bg-slate-700/60' },
            { icon: Edit2, title: 'Editar', onClick: () => onEdit(s), cls: 'text-slate-500 hover:text-white hover:bg-slate-700/60' },
            { icon: Trash2, title: 'Excluir', onClick: () => onDelete(s), cls: 'text-slate-500 hover:text-red-400 hover:bg-red-500/10' },
          ].map(({ icon: I, title, onClick, cls }) => (
            <button key={title} onClick={onClick} title={title} className={`p-1.5 rounded-lg transition-colors ${cls}`}>
              <I className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════ */
/*  Game Brand Icons                               */
/* ═══════════════════════════════════════════════ */
const GAME_BRANDS: Record<string, { abbr: string; color: string; svg?: string }> = {
  'Valorant':               { abbr: 'VAL', color: '#FF4655' },
  'Counter-Strike 2':       { abbr: 'CS2', color: '#DE9B35', svg: 'crosshair' },
  'Fortnite':               { abbr: 'FN',  color: '#00A2E8' },
  'Apex Legends':           { abbr: 'APX', color: '#CD3333' },
  'Call of Duty Warzone':   { abbr: 'COD', color: '#4CAF50' },
  'Overwatch 2':            { abbr: 'OW2', color: '#FA9C1E' },
  'Rainbow Six Siege':      { abbr: 'R6',  color: '#2E86C1' },
  'League of Legends':      { abbr: 'LoL', color: '#C89B3C' },
  'Teamfight Tactics':      { abbr: 'TFT', color: '#8E44AD' },
  'Dota 2':                 { abbr: 'D2',  color: '#BE1E2D' },
  'GTA RP':                 { abbr: 'GTA', color: '#0FA341', svg: 'star' },
  'Minecraft':              { abbr: 'MC',  color: '#62B147', svg: 'creeper' },
  'Roblox':                 { abbr: 'RBX', color: '#E2231A' },
  'Elden Ring / Soulslike': { abbr: 'ER',  color: '#C7A83E' },
  'Palworld':               { abbr: 'PW',  color: '#3CB5AE' },
  'FIFA / EA FC':           { abbr: 'FC',  color: '#326295', svg: 'ball' },
  'NBA 2K':                 { abbr: 'NBA', color: '#F58426' },
  'F1 / Racing':            { abbr: 'F1',  color: '#E10600' },
  'Horror Games':           { abbr: 'HRR', color: '#8E44AD', svg: 'ghost' },
  'Phasmophobia':           { abbr: 'PHS', color: '#1B4F72' },
  'Lethal Company':         { abbr: 'LC',  color: '#455A64' },
  'Streaming Highlights':   { abbr: 'HLT', color: '#E040FB', svg: 'clapperboard' },
  'Reacts':                 { abbr: 'RCT', color: '#FFB300', svg: 'laugh' },
  'IRL Moments':            { abbr: 'IRL', color: '#00ACC1', svg: 'camera' },
  'Just Chatting':          { abbr: 'JC',  color: '#9146FF', svg: 'message' },
  'Desafios & Apostas':     { abbr: 'DSF', color: '#FF6D00', svg: 'dice' },
  'Collabs & Crossovers':   { abbr: 'CLB', color: '#43A047', svg: 'handshake' },
};

const GameIcon: React.FC<{ title: string }> = ({ title }) => {
  const brand = GAME_BRANDS[title];
  if (!brand) return null;
  const base = 'shrink-0 w-9 h-9 rounded-xl flex items-center justify-center border';
  const bgStyle = { backgroundColor: brand.color + '18', borderColor: brand.color + '35' };

  if (brand.svg === 'creeper') return (
    <span className={base} style={bgStyle}>
      <svg viewBox="0 0 8 8" className="w-5 h-5" shapeRendering="crispEdges">
        <rect x="1" y="1" width="2" height="2" fill={brand.color}/>
        <rect x="5" y="1" width="2" height="2" fill={brand.color}/>
        <rect x="3" y="3" width="2" height="2" fill={brand.color}/>
        <rect x="2" y="5" width="1" height="2" fill={brand.color}/>
        <rect x="5" y="5" width="1" height="2" fill={brand.color}/>
        <rect x="3" y="5" width="2" height="1" fill={brand.color}/>
      </svg>
    </span>
  );
  if (brand.svg === 'crosshair') return (
    <span className={base} style={bgStyle}>
      <IconCrosshair className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'star') return (
    <span className={base} style={bgStyle}>
      <svg viewBox="0 0 24 24" className="w-5 h-5">
        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" fill={brand.color}/>
      </svg>
    </span>
  );
  if (brand.svg === 'ball') return (
    <span className={base} style={bgStyle}>
      <IconSoccerBall className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'ghost') return (
    <span className={base} style={bgStyle}>
      <IconGhost className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'clapperboard') return (
    <span className={base} style={bgStyle}>
      <IconClapperboard className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'laugh') return (
    <span className={base} style={bgStyle}>
      <IconLaugh className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'camera') return (
    <span className={base} style={bgStyle}>
      <IconCamera className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'message') return (
    <span className={base} style={bgStyle}>
      <IconMessageCircle className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'dice') return (
    <span className={base} style={bgStyle}>
      <IconDice className="w-5 h-5" color={brand.color} />
    </span>
  );
  if (brand.svg === 'handshake') return (
    <span className={base} style={bgStyle}>
      <IconHandshake className="w-5 h-5" color={brand.color} />
    </span>
  );

  // Text abbreviation (no more emoji fallback)
  return (
    <span
      className={`${base} text-[10px] font-black tracking-tight`}
      style={{ ...bgStyle, color: brand.color }}
    >
      {brand.abbr}
    </span>
  );
};

/* ═══════════════════════════════════════════════ */
/*  Trend Topic Card                               */
/* ═══════════════════════════════════════════════ */
const TrendCard: React.FC<{
  rank: number;
  title: string;
  subtitle?: string;
  traffic?: string | null;
  gameTitle?: string;
  thumbnail?: string | null;
  link?: string | null;
  tags?: string[];
  dimmed?: boolean;
  matchBadge?: string;
  onAutomate: (keyword: string) => void;
  isAutomating?: boolean;
}> = ({ rank, title, subtitle, traffic, gameTitle, thumbnail, link, tags, dimmed, matchBadge, onAutomate, isAutomating }) => (
  <div className={`group flex items-center gap-3.5 p-3.5 rounded-xl border transition-all duration-200 hover:shadow-md hover:shadow-black/10 ${
    dimmed
      ? 'bg-slate-800/20 border-slate-700/20 opacity-50 hover:opacity-80'
      : 'bg-slate-800/40 border-slate-700/30 hover:border-blue-500/30 hover:bg-slate-800/60'
  }`}>
    {/* thumbnail or rank badge */}
    {thumbnail ? (
      <div className="shrink-0 w-14 h-14 rounded-xl overflow-hidden bg-slate-800 ring-1 ring-slate-700/50">
        <img src={thumbnail} alt="" className="w-full h-full object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </div>
    ) : (
      <span className={`shrink-0 w-14 h-14 rounded-xl flex items-center justify-center text-[14px] font-black ${
        rank <= 3
          ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/30'
          : 'bg-slate-700/80 text-slate-400 border border-slate-600/50'
      }`}>
        #{rank}
      </span>
    )}
    {/* info */}
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2">
        <span className="text-[15px] font-semibold text-slate-200 group-hover:text-white truncate transition-colors">{title}</span>
        {matchBadge && (
          <span className="shrink-0 px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
            {matchBadge}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-1">
        {traffic && (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-semibold">
            <TrendingUp className="h-3 w-3" /> {traffic}
          </span>
        )}
        {subtitle && <span className="text-[11px] text-slate-500 truncate">{subtitle}</span>}
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
            className="text-[10px] text-blue-400 hover:text-blue-300 inline-flex items-center gap-0.5 shrink-0">
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        )}
      </div>
      {tags && tags.length > 0 && (
        <div className="flex items-center gap-1.5 mt-1.5">
          {tags.slice(0, 3).map((tag) => (
            <span key={tag} className="px-2 py-0.5 rounded text-[9px] font-medium bg-slate-700/60 text-slate-400 border border-slate-600/30">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
    {/* auto-action */}
    <button
      onClick={() => onAutomate(title)}
      disabled={isAutomating}
      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-bold text-blue-400 bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/20 hover:text-blue-300 disabled:opacity-30 transition-all opacity-0 group-hover:opacity-100"
    >
      {isAutomating ? <Spinner className="h-3 w-3" /> : <Rocket className="h-3 w-3" />}
      Usar
    </button>
  </div>
);

/* ═══════════════════════════════════════════════ */
/*  Automation Settings Strip                      */
/* ═══════════════════════════════════════════════ */
const SettingsStrip: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => api.settings.get() });
  const { data: pipelineStatus } = useQuery({ queryKey: ['pipeline', 'status'], queryFn: () => api.pipeline.status(), refetchInterval: 5000 });

  const toggle = useMutation({
    mutationFn: (patch: Record<string, any>) => api.settings.update(patch),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['settings'] }); pushToast({ kind: 'success', title: 'Atualizado' }); },
    onError: (err) => { pushToast({ kind: 'error', title: 'Erro', message: getApiError(err)?.message || '' }); },
  });

  if (!settings) return null;

  const items = [
    { icon: Cpu, label: 'Auto Geração', desc: pipelineStatus ? `${pipelineStatus.active_jobs} ativos · ${pipelineStatus.queued_jobs} fila` : '...', on: settings.auto_pipeline_enabled, fn: () => toggle.mutate({ auto_pipeline_enabled: !settings.auto_pipeline_enabled }), color: 'from-blue-500 to-cyan-400' },
    { icon: Shield, label: 'Auto-Aprovar', desc: `Score ≥ ${Math.round(settings.auto_approve_min_score * 100)}%`, on: settings.auto_approve_min_score > 0, fn: () => toggle.mutate({ auto_approve_min_score: settings.auto_approve_min_score > 0 ? 0 : 0.25 }), color: 'from-emerald-500 to-teal-400' },
    { icon: Zap, label: 'Auto-Publicar', desc: `${settings.max_posts_per_day}/dia`, on: settings.auto_publish_enabled, fn: () => toggle.mutate({ auto_publish_enabled: !settings.auto_publish_enabled }), color: 'from-violet-500 to-purple-400' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/60 border border-slate-700/40">
          <div className={`h-8 w-8 rounded-lg bg-gradient-to-br ${it.color} flex items-center justify-center shrink-0`}>
            <it.icon className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[11px] font-bold text-white">{it.label}</span>
            <span className="text-[10px] text-slate-500 block truncate">{it.desc}</span>
          </div>
          <button
            onClick={it.fn}
            disabled={toggle.isPending}
            className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${it.on ? 'bg-emerald-500' : 'bg-slate-700'}`}
          >
            <span className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform ${it.on ? 'left-[19px]' : 'left-[3px]'}`} />
          </button>
        </div>
      ))}
    </div>
  );
};

/* ═══════════════════════════════════════════════ */
/*  Dark-themed form components                    */
/* ═══════════════════════════════════════════════ */
const DarkInput = ({ label, value, onChange, placeholder, mono }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) => (
  <div>
    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">{label}</label>
    <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      className={`w-full px-3 py-2.5 bg-slate-800/80 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-colors outline-none ${mono ? 'font-mono text-xs' : ''}`} />
  </div>
);

const DarkSelect = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) => (
  <div>
    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">{label}</label>
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2.5 bg-slate-800/80 border border-slate-700/50 rounded-lg text-sm text-white focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-colors outline-none appearance-none"
      style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394a3b8' d='M2.5 4.5l3.5 3.5 3.5-3.5'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}>
      {options.map((o) => <option key={o.value} value={o.value} className="bg-slate-800">{o.label}</option>)}
    </select>
  </div>
);

const DarkTextarea = ({ label, value, onChange, placeholder, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) => (
  <div>
    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">{label}</label>
    <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows}
      className="w-full px-3 py-2.5 bg-slate-800/80 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-colors outline-none resize-none" />
  </div>
);

/* ═══════════════════════════════════════════════ */
/*  MAIN PAGE                                      */
/* ═══════════════════════════════════════════════ */
const Sources: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [trendTab, setTrendTab] = useState<'google' | 'topics'>('google');
  const [topicFilter, setTopicFilter] = useState<string>('todos');
  const [trendSearch, setTrendSearch] = useState('');
  const [selectedTrend, setSelectedTrend] = useState<string | null>(null);

  /* ── data ── */
  const { data: sourcesResp, isLoading: isLoadingSources } = useQuery({
    queryKey: ['sources', 'all'],
    queryFn: () => api.sources.list({ page: 1, page_size: 200, sort: 'updated_at:desc' }),
  });

  const { data: trendingAll, isLoading: isLoadingTrends, refetch: refetchTrends } = useQuery({
    queryKey: ['trending', 'all'],
    queryFn: () => api.trending.all('BR'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => api.settings.get() });
  const { data: pipelineStatus } = useQuery({ queryKey: ['pipeline', 'status'], queryFn: () => api.pipeline.status(), refetchInterval: 5000 });

  const allSources = sourcesResp?.data || [];
  const activeSources = useMemo(() => allSources.filter((s) => s.active), [allSources]);
  const googleTrends = trendingAll?.google?.items || [];
  const curatedTopics = trendingAll?.topics?.items || [];
  const topicCategories: string[] = trendingAll?.topics?.categories || [];
  const topStreamers = trendingAll?.streamers?.items || [];

  const selectedStreamer = useMemo(() => {
    if (!selectedTrend) return null;
    return (
      topStreamers.find((s: any) => s.username === selectedTrend) ||
      topStreamers.find((s: any) => s.displayName === selectedTrend) ||
      null
    );
  }, [topStreamers, selectedTrend]);

  const selectedLabel = selectedStreamer?.displayName || selectedTrend || '';
  const selectedUsername = selectedStreamer?.username || null;

  const { data: streamerClipsResp, isLoading: isLoadingStreamerClips } = useQuery({
    queryKey: ['trending', 'streamer', selectedUsername, 'clips'],
    queryFn: () => api.trending.streamerClips(selectedUsername as string),
    enabled: !!selectedUsername,
    staleTime: 60 * 1000,
  });
  const streamerClips = streamerClipsResp?.clips || [];

  /* ── filtered topics (for Sugestões tab) ── */
  const filteredTopics = useMemo(() => {
    let items = curatedTopics;
    if (topicFilter !== 'todos') items = items.filter((t: any) => t.category === topicFilter);
    if (trendSearch.trim()) {
      const q = trendSearch.toLowerCase();
      items = items.filter((t: any) => t.title.toLowerCase().includes(q) || (t.suggestion || '').toLowerCase().includes(q) || (t.tags || []).some((tag: string) => tag.toLowerCase().includes(q)));
    }
    return items;
  }, [curatedTopics, topicFilter, trendSearch]);

  /* ── filtered streamers (search only) ── */
  const filteredStreamers = useMemo(() => {
    if (!trendSearch.trim()) return topStreamers;
    const q = trendSearch.toLowerCase();
    return topStreamers.filter((s: any) => s.displayName?.toLowerCase().includes(q) || s.username?.toLowerCase().includes(q) || s.game?.toLowerCase().includes(q));
  }, [topStreamers, trendSearch]);


  const categoryLabels: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
    todos:      { label: 'Todos', icon: <IconFire className="w-3.5 h-3.5" color="#f97316" />, color: 'from-orange-500/20 to-red-500/20 border-orange-500/30' },
    fps:        { label: 'FPS', icon: <IconCrosshair className="w-3.5 h-3.5" color="#ef4444" />, color: 'from-red-500/20 to-rose-500/20 border-red-500/30' },
    moba:       { label: 'MOBA', icon: <IconSwords className="w-3.5 h-3.5" color="#8b5cf6" />, color: 'from-violet-500/20 to-purple-500/20 border-violet-500/30' },
    aventura:   { label: 'Aventura', icon: <IconCompass className="w-3.5 h-3.5" color="#10b981" />, color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30' },
    esportes:   { label: 'Esportes', icon: <IconSoccerBall className="w-3.5 h-3.5" color="#3b82f6" />, color: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30' },
    terror:     { label: 'Terror', icon: <IconGhost className="w-3.5 h-3.5" color="#a855f7" />, color: 'from-purple-500/20 to-fuchsia-500/20 border-purple-500/30' },
    variedades: { label: 'Variedades', icon: <IconClapperboard className="w-3.5 h-3.5" color="#f59e0b" />, color: 'from-amber-500/20 to-yellow-500/20 border-amber-500/30' },
  };

  /* ── mutations ── */
  const runAllMutation = useMutation({
    mutationFn: async () => { for (const s of activeSources) await api.pipeline.runFull(s.id); },
    onSuccess: () => { pushToast({ kind: 'success', title: 'Pipeline rodando para todas as fontes!' }); qc.invalidateQueries({ queryKey: ['jobs'] }); },
    onError: (err) => { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); },
  });

  const pipelineMutation = useMutation({
    mutationFn: (sourceId: string) => api.pipeline.runFull(sourceId),
    onSuccess: (job) => {
      pushToast({ kind: 'success', title: 'Pipeline iniciado!', message: `Job ${job.id}` });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      // Ensure the user sees progress immediately (the most common complaint was "nothing happens").
      if (!String(window.location.hash || '').startsWith('#/jobs/')) {
        window.location.hash = `/jobs/${job.id}`;
      }
    },
    onError: (err) => { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); },
  });

  const runClipMutation = useMutation({
    mutationFn: (payload: {
      streamer_username: string;
      streamer_displayName?: string;
      clip_url: string;
      clip_title?: string;
      clip_id?: string;
      game?: string;
    }) => api.pipeline.runClip(payload),
    onSuccess: (res) => {
      pushToast({ kind: 'success', title: 'Automação iniciada!', message: `Job ${res.job.id}` });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['clips'] });
      // Jump to Postagem, filtered to the ingest that was just created.
      window.location.hash = `/studio?ingest=${encodeURIComponent(res.ingest.id)}&job=${encodeURIComponent(res.job.id)}`;
    },
    onError: (err) => { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); },
  });

  const createMutation = useMutation({
    mutationFn: api.sources.create,
    onSuccess: () => { pushToast({ kind: 'success', title: 'Fonte criada' }); qc.invalidateQueries({ queryKey: ['sources'] }); setModalOpen(false); },
    onError: (err) => { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: SourceCreate }) => api.sources.update(id, data),
    onSuccess: () => { pushToast({ kind: 'success', title: 'Fonte atualizada' }); qc.invalidateQueries({ queryKey: ['sources'] }); setModalOpen(false); },
    onError: (err) => { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); },
  });

  const deleteMutation = useMutation({
    mutationFn: api.sources.delete,
    onSuccess: () => { pushToast({ kind: 'success', title: 'Fonte removida' }); qc.invalidateQueries({ queryKey: ['sources'] }); },
    onError: (err) => { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); },
  });

  /* ── automate from trend ── */
  const automateFromTrend = (keyword: string) => {
    // Set selected trend for display
    setSelectedTrend(keyword);
    pushToast({ kind: 'success', title: `"${keyword}" selecionado!`, message: 'Agora selecione um streamer e clique em um clipe do B.O. para automatizar.' });
  };

  const runPipelineForTrend = () => {
    if (!selectedTrend) return;
    if (activeSources.length === 0) {
      pushToast({ kind: 'error', title: 'Sem fontes ativas', message: 'Adicione e ative ao menos uma fonte.' });
      return;
    }
    const label = selectedLabel || selectedTrend;

    // If a streamer was selected from the Twitch list, run only sources that look related to it.
    let targets = activeSources;
    if (selectedStreamer) {
      const tokens = [selectedStreamer.username, selectedStreamer.displayName]
        .filter(Boolean)
        .map((t: string) => t.toLowerCase());
      targets = activeSources.filter((s) => {
        const hay = `${s.name} ${s.platform_id} ${s.notes || ''}`.toLowerCase();
        return tokens.some((t) => hay.includes(t));
      });
    }

    if (targets.length === 0) {
      pushToast({ kind: 'error', title: 'Nenhuma fonte encontrada', message: `Crie/ative uma fonte para "${label}".` });
      return;
    }

    pushToast({ kind: 'success', title: `Gerando conteúdo de "${label}"`, message: `Buscando em ${targets.length} fonte(s)...` });

    // Start the first job, then navigate to its details so the user sees progress/logs.
    (async () => {
      try {
        const first = targets[0];
        const job = await pipelineMutation.mutateAsync(first.id);
        // HashRouter: this will become #/jobs/<id>
        window.location.hash = `/jobs/${job.id}`;
        for (const s of targets.slice(1)) pipelineMutation.mutate(s.id);
      } catch {
        // errors are already handled by the mutation onError
      }
    })();
  };

  /* ── modal ── */
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Source | null>(null);
  const [name, setName] = useState('');
  const [srcPlatform, setSrcPlatform] = useState<SourcePlatform>('youtube');
  const [sourceId, setSourceId] = useState('');
  const [language, setLanguage] = useState('pt-BR');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [autoIngest, setAutoIngest] = useState(false);

  const resetForm = () => { setName(''); setSrcPlatform('youtube'); setSourceId(''); setLanguage('pt-BR'); setTags(''); setNotes(''); setIsActive(true); setAutoIngest(false); };
  const openCreate = () => { setEditing(null); resetForm(); setModalOpen(true); };
  const openEdit = (s: Source) => {
    setEditing(s); setName(s.name||''); setSrcPlatform(s.platform); setSourceId(s.platform_id||'');
    setLanguage(s.language||'pt-BR'); setTags((s.tags||[]).join(', ')); setNotes(s.notes||'');
    setIsActive(!!s.active); setAutoIngest(!!s.auto_ingest); setModalOpen(true);
  };

  const submit = async () => {
    const payload: SourceCreate = {
      name: name.trim(), platform: srcPlatform, platform_id: sourceId.trim(),
      language: language.trim() || 'pt-BR', active: isActive, auto_ingest: autoIngest,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean), notes: notes.trim() || undefined,
    };
    if (!payload.name || !payload.platform_id) { pushToast({ kind: 'error', title: 'Preencha nome e ID da fonte' }); return; }
    if (editing) await updateMutation.mutateAsync({ id: editing.id, data: payload });
    else await createMutation.mutateAsync(payload);
  };

  const toggleActive = async (s: Source) => {
    await updateMutation.mutateAsync({ id: s.id, data: { name: s.name, platform: s.platform, platform_id: s.platform_id, language: s.language || 'pt-BR', active: !s.active, auto_ingest: s.auto_ingest, tags: s.tags || [], notes: s.notes } });
  };

  const testConnection = async (s: Source) => {
    try { await api.sources.get(s.id); pushToast({ kind: 'success', title: 'Conexão OK', message: `${s.name} ✓` }); }
    catch (err) { pushToast({ kind: 'error', title: 'Falha', message: getApiError(err)?.message || '' }); }
  };

  const remove = async (s: Source) => {
    if (!confirm(`Remover "${s.name}"?`)) return;
    await deleteMutation.mutateAsync(s.id);
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-5 animate-fade-in">

      {/* ════════ HEADER ════════ */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Automações</h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure e rode seu pipeline de clipes com um clique. Use tendências para gerar conteúdo viral.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-sm font-medium text-white transition-colors shrink-0"
        >
          <Plus className="h-4 w-4" /> Nova Fonte
        </button>
      </div>

      {/* ════════ QUICK ACTIONS ════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <QuickAction
          icon={Rocket}
          label="Automatizar Tudo"
          description={`Rodar pipeline em ${activeSources.length} fontes ativas agora`}
          gradient="bg-gradient-to-br from-blue-500 to-violet-500 shadow-blue-500/25"
          onClick={() => runAllMutation.mutate()}
          disabled={activeSources.length === 0}
          loading={runAllMutation.isPending}
        />
        <QuickAction
          icon={Sparkles}
          label="Gerar a Partir de Trends"
          description="Pipeline automático + tendências do momento"
          gradient="bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/25"
          onClick={() => automateFromTrend('trending')}
          disabled={activeSources.length === 0}
          loading={pipelineMutation.isPending}
        />
      </div>

      {/* ════════ SETTINGS STRIP ════════ */}
      <SettingsStrip />

      {/* ════════ TENDÊNCIAS (full width) ════════ */}
      <div className="bg-slate-900/60 backdrop-blur border border-slate-700/40 rounded-xl overflow-hidden">
        {/* header: tabs + search + refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3 border-b border-slate-700/30">
          <div className="flex items-center gap-1">
            {[
              { key: 'google' as const, label: 'Em Alta Gaming', icon: Flame, color: 'from-orange-500 to-red-500' },
              { key: 'topics' as const, label: 'Sugestões de Conteúdo', icon: Sparkles, color: 'from-violet-500 to-purple-500' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setTrendTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12px] font-bold transition-all ${
                  trendTab === tab.key
                    ? 'text-white bg-gradient-to-r ' + tab.color + ' shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={trendSearch}
                onChange={(e) => setTrendSearch(e.target.value)}
                placeholder="Buscar..."
                className="w-44 pl-8 pr-3 py-1.5 bg-slate-800/80 border border-slate-700/50 rounded-lg text-[11px] text-white placeholder-slate-500 focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 outline-none transition-colors"
              />
            </div>
            <button
              onClick={() => refetchTrends()}
              className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-slate-700/60 transition-colors"
              title="Atualizar tendências"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            {trendingAll?.steam?.updated_at && trendTab === 'google' && (
              <span className="text-[9px] text-slate-600 hidden sm:inline">
                {new Date(trendingAll.steam.updated_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </div>

        {/* category filters — only on Sugestões tab */}
        {trendTab === 'topics' && (
          <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-slate-700/20 overflow-x-auto scrollbar-none">
            {['todos', ...topicCategories].map((cat) => {
              const info = categoryLabels[cat] || { label: cat, icon: <Tag className="w-3.5 h-3.5" />, color: '' };
              const count = cat === 'todos'
                ? curatedTopics.length
                : curatedTopics.filter((t: any) => t.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setTopicFilter(cat)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all border ${
                    topicFilter === cat
                      ? `text-white bg-gradient-to-r ${info.color} shadow-sm`
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border-transparent'
                  }`}
                >
                  {info.icon}
                  {info.label}
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                    topicFilter === cat ? 'bg-white/15 text-white' : 'bg-slate-800 text-slate-500'
                  }`}>{count}</span>
                </button>
              );
            })}
            {topicFilter !== 'todos' && (
              <button
                onClick={() => setTopicFilter('todos')}
                className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 transition-all whitespace-nowrap shrink-0"
              >
                <X className="h-3 w-3" /> Limpar filtro
              </button>
            )}
          </div>
        )}

        {/* content */}
        <div className="p-4">
          {isLoadingTrends ? (
            <div className="py-16 flex flex-col items-center gap-2">
              <Spinner className="h-6 w-6 text-amber-400" />
              <span className="text-sm text-slate-400">Buscando tendências...</span>
            </div>
          ) : trendTab === 'google' ? (
            <div className="space-y-6">
              {/* ─── Top Streamers BR ─── */}
              {filteredStreamers.length > 0 && (
                <div>
                  <div className="flex items-center gap-2.5 mb-3 px-0.5">
                    <IconFire className="w-4 h-4" color="#f97316" />
                    <span className="text-[12px] font-bold text-white tracking-wide">Streamers em Alta</span>
                    <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">LIVE</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                    {filteredStreamers.slice(0, 30).map((streamer: any) => (
                      <div
                        key={streamer.username || streamer.rank}
                        className="group flex gap-3 p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/30 hover:border-violet-500/30 hover:bg-slate-800/60 transition-all duration-200 hover:shadow-md hover:shadow-black/10 cursor-pointer"
                        onClick={() => { setSelectedTrend(streamer.username || streamer.displayName); }}
                      >
                        <div className="relative shrink-0 w-[52px] h-[52px] rounded-full overflow-hidden bg-slate-700/50 ring-2 ring-violet-500/40 group-hover:ring-violet-500/70 transition-all">
                          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white text-[14px] font-extrabold select-none">
                            {String(streamer.displayName || streamer.username || '?').trim().replace(/\s+/g, ' ').slice(0, 2).toUpperCase() || '?'}
                          </div>
                          <img
                            src={mediaUrl(streamer.thumbnail) || avatarDataUrl(streamer.displayName || streamer.username)}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-200"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onLoad={(e) => { e.currentTarget.style.opacity = '1'; }}
                            onError={(e) => {
                              e.currentTarget.src = avatarDataUrl(streamer.displayName || streamer.username);
                              e.currentTarget.style.opacity = '1';
                            }}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-bold text-slate-200 group-hover:text-white truncate transition-colors">{streamer.displayName}</div>
                          <div className="text-[10px] text-violet-400 truncate">{streamer.game || 'Streaming'}</div>
                          <div className="flex items-center gap-2 mt-1">
                            {streamer.viewers > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                {streamer.viewers >= 1000 ? `${(streamer.viewers / 1000).toFixed(1)}K` : streamer.viewers}
                              </span>
                            )}
                            <span className="text-[9px] text-slate-600 font-bold">#{streamer.rank}</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSelectedTrend(streamer.username || streamer.displayName); }}
                          className="shrink-0 self-center p-1.5 rounded-lg text-violet-400/60 hover:text-violet-300 hover:bg-violet-500/10 transition-all opacity-0 group-hover:opacity-100"
                          title="Criar clipes deste streamer"
                        >
                          <Rocket className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}


              {/* ??? Selected Streamer (only) ??? */}
              {selectedTrend ? (
                <div className="space-y-5">
                  <div className="bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10 border border-violet-500/20 rounded-xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        {selectedStreamer ? (
                          <div className="relative w-12 h-12 rounded-full overflow-hidden ring-2 ring-violet-500/60 bg-slate-800">
                            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white text-[14px] font-extrabold select-none">
                              {String(selectedStreamer.displayName || selectedStreamer.username || '?').trim().replace(/\s+/g, ' ').slice(0, 2).toUpperCase() || '?'}
                            </div>
                            <img
                              src={mediaUrl(selectedStreamer.thumbnail) || avatarDataUrl(selectedStreamer.displayName || selectedStreamer.username)}
                              alt=""
                              className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-200"
                              referrerPolicy="no-referrer"
                              onLoad={(e) => { e.currentTarget.style.opacity = '1'; }}
                              onError={(e) => {
                                e.currentTarget.src = avatarDataUrl(selectedStreamer.displayName || selectedStreamer.username);
                                e.currentTarget.style.opacity = '1';
                              }}
                            />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-white" />
                          </div>
                        )}
                        <div>
                          <span className="text-[16px] font-bold text-white block">Streamer Selecionado</span>
                          <span className="text-[12px] text-slate-400">Selecione um clipe abaixo para automatizar</span>
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedTrend(null)}
                        className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/50 transition-colors"
                        title="Escolher outro"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 p-5 bg-slate-800/60 rounded-xl border border-slate-700/50">
                      <div className="flex-1 text-center sm:text-left">
                        <h3 className="text-2xl font-bold text-white mb-2">{selectedLabel}</h3>
                        {selectedStreamer && (
                          <div className="flex items-center justify-center sm:justify-start gap-3 mb-2">
                            {selectedStreamer.isLive && (
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                LIVE - {selectedStreamer.viewers >= 1000 ? (selectedStreamer.viewers / 1000).toFixed(1) + 'K' : selectedStreamer.viewers} viewers
                              </span>
                            )}
                            {selectedStreamer.game && (
                              <span className="text-[11px] text-violet-400 font-medium">{selectedStreamer.game}</span>
                            )}
                          </div>
                        )}
                        <p className="text-sm text-slate-400">
                          Clique em um clipe do <span className="text-violet-400 font-medium">B.O.</span> para baixar e automatizar.
                        </p>
                      </div>
                    </div>
                  </div>
              
                  {selectedStreamer && (
                    <div>
                      <div className="flex items-center gap-2.5 mb-3 px-0.5">
                        <IconChart className="w-4 h-4" color="#a78bfa" />
                        <span className="text-[14px] font-bold text-slate-200 tracking-wide">B.O. do {selectedStreamer.displayName}</span>
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-slate-800 text-slate-400 border border-slate-700">Clipes da semana</span>
                      </div>
              
                      {isLoadingStreamerClips ? (
                        <div className="py-10 flex flex-col items-center gap-2">
                          <Spinner className="h-6 w-6 text-violet-400" />
                          <span className="text-sm text-slate-400">Carregando clipes...</span>
                        </div>
                      ) : runClipMutation.isPending ? (
                        <div className="py-10 flex flex-col items-center gap-2">
                          <Spinner className="h-6 w-6 text-violet-400" />
                          <span className="text-sm text-slate-400">Iniciando automação...</span>
                        </div>
                      ) : streamerClips.length === 0 ? (
                        <div className="py-10 text-center text-sm text-slate-500">Nenhum clipe encontrado para este streamer.</div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {[...streamerClips].sort((a: any, b: any) => (Number(b.score || 0) - Number(a.score || 0)) || (Number(b.views || 0) - Number(a.views || 0))).slice(0, 10).map((c: any) => (
                            <button
                              key={c.id}
                              type="button"
                              className="group flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/30 hover:border-violet-500/30 hover:bg-slate-800/60 transition-all duration-200 hover:shadow-md hover:shadow-black/10"
                              onClick={() => {
                                if (!selectedStreamer?.username) return;
                                runClipMutation.mutate({
                                  streamer_username: selectedStreamer.username,
                                  streamer_displayName: selectedStreamer.displayName,
                                  clip_url: c.url,
                                  clip_title: c.title,
                                  clip_id: c.id,
                                  game: c.game,
                                });
                              }}
                              disabled={runClipMutation.isPending}
                            >
                              {c.thumbnail ? (
                                <div className="shrink-0 w-20 h-12 rounded-lg overflow-hidden bg-slate-800 ring-1 ring-slate-700/50">
                                  <img
                                      src={mediaUrl(c.thumbnail) || ''}
                                      alt=""
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                  />
                                </div>
                              ) : (
                                <span className="shrink-0 w-20 h-12 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-500">CLIP</span>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-[12px] font-bold text-slate-200 group-hover:text-white line-clamp-2 transition-colors">{c.title || 'Clip'}</div>
                                <div className="flex items-center gap-2 mt-1">
                                  {typeof c.score === 'number' && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-300" /> {c.score}% bombar
                                    </span>
                                  )}
                                  {typeof c.views === 'number' && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                                      <TrendingUp className="h-3 w-3" /> {c.views >= 1000 ? (c.views / 1000).toFixed(1) + 'K' : c.views} views
                                    </span>
                                  )}
                                  {c.game ? (
                                    <span className="text-[10px] text-violet-400 truncate">{c.game}</span>
                                  ) : (
                                    <span className="text-[10px] text-slate-500">Twitch</span>
                                  )}
                                  {typeof c.duration === 'number' && (
                                    <span className="text-[10px] text-slate-600">{Math.round(c.duration)}s</span>
                                  )}
                                </div>
                              </div>
                              <a
                                href={c.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="shrink-0 p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-colors"
                                title="Abrir na Twitch"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-10 text-center text-sm text-slate-500">Selecione um Streamer acima e automatize</div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredTopics.length === 0 && (
                <div className="md:col-span-3 py-10 text-center text-sm text-slate-500">Nenhuma sugestão nessa categoria.</div>
              )}
              {filteredTopics.map((item: any) => (
                <TrendCard
                  key={item.rank}
                  rank={item.rank}
                  title={item.title}
                  subtitle={item.suggestion}
                  gameTitle={item.title}
                  tags={item.tags}
                  thumbnail={item.thumbnail}
                  onAutomate={automateFromTrend}
                  isAutomating={pipelineMutation.isPending}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ════════ SOURCES ════════ */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-bold text-white">Fontes de Conteúdo</h2>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">{allSources.length}</span>
          </div>
          <button onClick={openCreate} className="text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors inline-flex items-center gap-1">
            <Plus className="h-3 w-3" /> Adicionar
          </button>
        </div>

        {isLoadingSources ? (
          <div className="py-12 flex flex-col items-center gap-2">
            <Spinner className="h-6 w-6 text-blue-400" />
            <span className="text-sm text-slate-400">Carregando...</span>
          </div>
        ) : allSources.length === 0 ? (
          <div className="py-12 flex flex-col items-center gap-3">
            <div className="h-14 w-14 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center">
              <Radio className="h-7 w-7 text-slate-600" />
            </div>
            <p className="text-sm text-slate-400">Nenhuma fonte cadastrada</p>
            <button onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-violet-500 rounded-lg text-sm font-semibold text-white shadow-lg shadow-blue-500/20">
              <Plus className="h-4 w-4" /> Criar Primeira Fonte
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {allSources.map((s) => (
              <SourceCard
                key={s.id}
                source={s}
                onEdit={openEdit}
                onDelete={remove}
                onToggle={toggleActive}
                onTest={testConnection}
                onPipeline={(src) => {
                  pipelineMutation.mutateAsync(src.id)
                    .then((job) => { window.location.hash = `/jobs/${job.id}`; })
                    .catch(() => {});
                }}
                isPipelinePending={pipelineMutation.isPending}
              />
            ))}
          </div>
        )}
      </div>

      {/* ════════ MODAL ════════ */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Fonte' : 'Nova Fonte'} size="lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] text-slate-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" /> Nome, plataforma e ID são obrigatórios</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setModalOpen(false)} disabled={isSaving} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 bg-slate-700 hover:bg-slate-600 transition-colors disabled:opacity-50">Cancelar</button>
              <button onClick={submit} disabled={isSaving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-violet-500 hover:from-blue-600 hover:to-violet-600 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50">
                {isSaving ? <Spinner className="h-4 w-4 text-white" /> : null}
                {isSaving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <DarkInput label="Nome" value={name} onChange={setName} placeholder="Ex: Gaules" />
          <DarkSelect label="Plataforma" value={srcPlatform} onChange={(v) => setSrcPlatform(v as SourcePlatform)}
            options={[{ value: 'youtube', label: 'YouTube' }, { value: 'twitch', label: 'Twitch' }, { value: 'kick', label: 'Kick' }, { value: 'other', label: 'Outro' }]} />
          <DarkInput label="ID da Fonte" value={sourceId} onChange={setSourceId} placeholder="Channel ID ou username" mono />
          <DarkInput label="Idioma" value={language} onChange={setLanguage} placeholder="pt-BR" />
          <div className="md:col-span-2">
            <DarkInput label="Tags (separadas por vírgula)" value={tags} onChange={setTags} placeholder="games, react, clips" />
          </div>
          <div className="md:col-span-2">
            <DarkTextarea label="Notas" value={notes} onChange={setNotes} placeholder="Anotações sobre esta fonte..." rows={3} />
          </div>
          <div className="md:col-span-2 flex items-center gap-6">
            {[
              { checked: isActive, set: setIsActive, label: 'Ativo', color: 'peer-checked:bg-emerald-500' },
              { checked: autoIngest, set: setAutoIngest, label: 'Auto-ingest', color: 'peer-checked:bg-violet-500' },
            ].map((sw) => (
              <label key={sw.label} className="flex items-center gap-3 cursor-pointer group">
                <div className="relative">
                  <input type="checkbox" checked={sw.checked} onChange={(e) => sw.set(e.target.checked)} className="sr-only peer" />
                  <div className={`w-9 h-5 rounded-full bg-slate-600 ${sw.color} transition-colors`} />
                  <div className="absolute top-[3px] left-[3px] w-[14px] h-[14px] bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-4" />
                </div>
                <span className="text-sm text-slate-300 group-hover:text-white transition-colors">{sw.label}</span>
              </label>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Sources;
