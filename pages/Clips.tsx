import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError, mediaUrl } from '../apiClient';
import type { Clip, ClipStatus } from '../types';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/ui/Badge';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Grid3X3,
  LayoutList,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Wand2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

/* ── SVG Platform Logos ── */
const YouTubeLogo = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.015 3.015 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FF0000"/>
  </svg>
);

const TikTokLogo = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.51a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.19 8.19 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z" fill="#fff"/>
  </svg>
);

const ShortsLogo = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M10 14.65v-5.3L15 12l-5 2.65zm7.77-4.33-1.2-.5L18 9.06c1.8-.79 2.3-3.11.96-4.45a2.97 2.97 0 0 0-4.22.09l-1.48 1.62-.8-.36 1.48-1.62A4.3 4.3 0 0 1 20.01 4c1.93 1.93 1.21 5.15-1.37 6.09zm-5.15 5.27-.72.78A4.3 4.3 0 0 1 5.8 20c-1.93-1.93-1.21-5.15 1.37-6.09l1.2.5L6.94 15.2c-1.8.79-2.3 3.11-.96 4.45a2.97 2.97 0 0 0 4.22-.09l1.48-1.62.94.42z" fill="#FF0000"/>
  </svg>
);

/* ── helpers ── */
const fmtDate = (iso: string) => {
  const d = new Date(iso);
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

const statusOptions: { value: string; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'candidate', label: 'Candidato' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' },
  { value: 'rendering', label: 'Renderizando' },
  { value: 'rendered', label: 'Renderizado' },
  { value: 'published', label: 'Publicado' },
  { value: 'failed', label: 'Falhou' },
];

const platformOptions = [
  { value: 'all', label: 'Todas' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube_shorts', label: 'Shorts' },
];

/* ── Platform Badge Overlay ── */
const PlatformOverlay = ({ platform }: { platform?: string }) => {
  const p = (platform || 'youtube_shorts').toLowerCase();
  if (p.includes('tiktok')) return (
    <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-sm rounded-lg px-2.5 py-1">
      <TikTokLogo className="h-3.5 w-3.5" />
      <span className="text-[11px] font-semibold text-white">TikTok</span>
    </div>
  );
  return (
    <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-sm rounded-lg px-2.5 py-1">
      <ShortsLogo className="h-3.5 w-3.5" />
      <span className="text-[11px] font-semibold text-white">Shorts</span>
    </div>
  );
};

/* ── Score Ring (high-res SVG — no aliasing) ── */
const ScoreRing = ({ score, size = 'md' }: { score: number; size?: 'sm' | 'md' }) => {
  const pct = Math.round(score * 100);
  const dim = size === 'sm' ? 36 : 44;
  // Large internal viewBox → browser down-scales with proper AA
  const R = 90;           // radius in viewBox coords
  const SW = 14;          // stroke in viewBox coords
  const VB = (R + SW) * 2; // 208
  const C = VB / 2;       // center = 104
  const circ = 2 * Math.PI * R;
  const offset = circ - (score * circ);
  const color = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <div className="relative flex items-center justify-center flex-shrink-0" style={{ width: dim, height: dim }}>
      <svg
        width={dim} height={dim}
        viewBox={`0 0 ${VB} ${VB}`}
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="geometricPrecision"
      >
        {/* Background track */}
        <circle cx={C} cy={C} r={R} fill="none" stroke="#1e293b" strokeWidth={SW} />
        {/* Score arc — start from top (rotate -90° via SVG transform) */}
        <circle cx={C} cy={C} r={R} fill="none" stroke={color} strokeWidth={SW}
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          transform={`rotate(-90 ${C} ${C})`}
          style={{ transition: 'stroke-dashoffset 0.7s ease-out' }} />
      </svg>
      <span className={`absolute font-bold text-white ${size === 'sm' ? 'text-[9px]' : 'text-[11px]'}`}>{pct}</span>
    </div>
  );
};

/* ── Smooth SVG Play Icon ── */
const PlayIcon = () => (
  <svg width="16" height="18" viewBox="0 0 16 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 7.268a2 2 0 0 1 0 3.464L3 17.856A2 2 0 0 1 0 16.124V1.876A2 2 0 0 1 3 .144L15 7.268Z" fill="white"/>
  </svg>
);

/* ── Smooth SVG Spinner ── */
const SmoothSpinner = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg" className="animate-spin">
    <circle cx="25" cy="25" r="20" fill="none" stroke="rgba(59,130,246,0.2)" strokeWidth="4" />
    <circle cx="25" cy="25" r="20" fill="none" stroke="#60a5fa" strokeWidth="4"
      strokeDasharray="80 126" strokeLinecap="round" />
  </svg>
);

/* ── Video Preview on Hover ── */
const VideoPreview = ({ videoUrl, thumbUrl, title }: { videoUrl?: string; thumbUrl?: string; title: string }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [posterReady, setPosterReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  // On mount: if video exists but no thumb, load video and seek to grab a poster frame
  useEffect(() => {
    if (!videoUrl || thumbUrl) return;
    const v = videoRef.current;
    if (!v) return;
    const onSeeked = () => { setPosterReady(true); };
    const onLoaded = () => { v.currentTime = 2; }; // seek to 2s for a good frame
    v.addEventListener('loadeddata', onLoaded);
    v.addEventListener('seeked', onSeeked);
    v.preload = 'metadata';
    v.load();
    return () => {
      v.removeEventListener('loadeddata', onLoaded);
      v.removeEventListener('seeked', onSeeked);
    };
  }, [videoUrl, thumbUrl]);

  const handleEnter = useCallback(() => {
    if (!videoUrl) return;
    timerRef.current = setTimeout(() => {
      setPlaying(true);
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
      }
    }, 500);
  }, [videoUrl]);

  const handleLeave = useCallback(() => {
    clearTimeout(timerRef.current);
    if (playing && videoRef.current) {
      videoRef.current.pause();
      // Seek back to poster frame
      videoRef.current.currentTime = 2;
    }
    setPlaying(false);
  }, [playing]);

  const toggleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setMuted(m => !m);
    if (videoRef.current) videoRef.current.muted = !videoRef.current.muted;
  }, []);

  const hasVideoSrc = !!videoUrl;
  const showVideoElement = hasVideoSrc && (posterReady || !!thumbUrl);

  return (
    <div
      className="absolute inset-0"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      {/* Static thumbnail image (if provided) */}
      {thumbUrl && (
        <img
          src={mediaUrl(thumbUrl)}
          alt={title}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            playing ? 'opacity-0' : 'opacity-100 group-hover:scale-105'
          } transition-transform duration-500`}
        />
      )}

      {/* Video element: shows poster frame when paused, plays on hover */}
      {hasVideoSrc && (
        <video
          ref={videoRef}
          src={mediaUrl(videoUrl!)}
          muted={muted}
          loop
          playsInline
          preload={thumbUrl ? 'none' : 'metadata'}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            thumbUrl && !playing ? 'opacity-0' : posterReady || playing ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Fallback: no video at all — gradient placeholder */}
      {!hasVideoSrc && !thumbUrl && (
        <div className="w-full h-full bg-gradient-to-br from-slate-700/80 via-slate-800 to-slate-900 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-xl bg-slate-600/30 border border-slate-500/20 flex items-center justify-center">
              <Film className="h-5 w-5 text-slate-400" />
            </div>
            <span className="text-[10px] text-slate-500 font-medium">Sem preview</span>
          </div>
        </div>
      )}

      {/* Mute toggle — visible during playback */}
      {playing && hasVideoSrc && (
        <button
          onClick={toggleMute}
          className="absolute bottom-3 left-3 z-10 w-7 h-7 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/80 transition-colors"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      )}

      {/* PREVIEW badge — visible during playback */}
      {playing && (
        <div className="absolute top-3 right-12 z-10 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm rounded-lg px-2 py-1">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          <span className="text-[10px] font-bold text-white tracking-wide">PREVIEW</span>
        </div>
      )}
    </div>
  );
};

/* ── Custom Dropdown ── */
const FilterDropdown = ({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-700/50 text-sm text-slate-300 hover:border-slate-600 transition-colors"
      >
        <span className="text-slate-500 text-xs">{label}:</span>
        <span className="font-medium text-white">{selected?.label || value}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 mt-1 z-20 bg-slate-800 border border-slate-700 rounded-xl py-1 min-w-[140px] shadow-xl shadow-black/40">
            {options.map(o => (
              <button
                key={o.value}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                  o.value === value
                    ? 'bg-blue-600/20 text-blue-400'
                    : 'text-slate-300 hover:bg-slate-700/50'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/* ── Video Card ── */
const VideoCard = ({ clip, onOpen, onStudio, onApprove, onReject, isPending }: {
  clip: Clip;
  onOpen: () => void;
  onStudio: () => void;
  onApprove: () => void;
  onReject: () => void;
  isPending: boolean;
}) => {
  const isProcessing = clip.status === 'rendering' || clip.status === 'publishing';

  return (
    <div className="group relative bg-gradient-to-b from-slate-800/80 to-slate-900/90 border border-slate-700/40 rounded-2xl overflow-hidden hover:border-slate-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/5 hover:-translate-y-0.5">
      {/* Thumbnail / Video Preview */}
      <div className="relative aspect-video bg-slate-800/50 cursor-pointer overflow-hidden" onClick={onOpen}>
        <VideoPreview
          videoUrl={clip.video_url}
          thumbUrl={clip.thumb_url}
          title={clip.title}
        />

        {/* Top overlay row: platform + duration */}
        <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between z-[5]">
          <PlatformOverlay />
          <div className="bg-black/60 backdrop-blur-sm rounded-lg px-2 py-0.5">
            <span className="text-[11px] font-mono font-bold text-white">{fmtDuration(clip.duration_sec)}</span>
          </div>
        </div>

        {/* Processing overlay */}
        {isProcessing && (
          <div className="absolute inset-0 bg-slate-900/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2 z-[5]">
            <div className="relative">
              <SmoothSpinner size={40} />
              <Sparkles className="h-4 w-4 text-blue-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <span className="text-xs font-semibold text-blue-300">Processando AI...</span>
          </div>
        )}

        {/* Hover play indicator (hidden when video preview is active) */}
        {!clip.video_url && (
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 z-[5]">
            <div className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
              <PlayIcon />
            </div>
          </div>
        )}

        {/* Bottom gradient */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900/90 to-transparent pointer-events-none z-[4]" />
      </div>

      {/* Info Section */}
      <div className="px-4 pt-3 pb-4 space-y-3">
        {/* Date + Status */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 font-medium">{fmtDate(clip.created_at)}</span>
          <StatusBadge status={clip.status} />
        </div>

        {/* Title */}
        <h3
          className="text-[13px] font-semibold text-slate-100 line-clamp-2 leading-[1.4] cursor-pointer hover:text-blue-400 transition-colors"
          onClick={onOpen}
        >
          {clip.title || 'Clip sem título'}
        </h3>

        {/* Score bar */}
        <div className="flex items-center gap-3 bg-slate-800/50 rounded-xl px-3 py-2.5 border border-slate-700/30">
          <ScoreRing score={clip.score} />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Score Viral</div>
            <div className="text-sm font-bold text-white mt-0.5">{(clip.score * 100).toFixed(0)}%</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 pt-1">
          <button
            onClick={onOpen}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-semibold text-slate-400 hover:text-white hover:bg-white/5 transition-all duration-200"
            title="Abrir detalhes"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir
          </button>

          <div className="w-px h-5 bg-slate-700/50" />
          <button
            onClick={onStudio}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-semibold text-blue-300 hover:text-white hover:bg-blue-500/10 transition-all duration-200"
            title="Abrir em Postagem"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Postagem
          </button>

          {clip.status === 'candidate' && (
            <>
              <div className="w-px h-5 bg-slate-700/50" />
              <button
                onClick={onApprove}
                disabled={isPending}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/10 transition-all duration-200 disabled:opacity-30"
                title="Aprovar clip"
              >
                <Check className="h-3.5 w-3.5" />
                Aprovar
              </button>
              <div className="w-px h-5 bg-slate-700/50" />
              <button
                onClick={onReject}
                disabled={isPending}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-semibold text-red-400 hover:bg-red-500/10 transition-all duration-200 disabled:opacity-30"
                title="Rejeitar clip"
              >
                <X className="h-3.5 w-3.5" />
                Rejeitar
              </button>
            </>
          )}

          {clip.video_url && (
            <>
              <div className="w-px h-5 bg-slate-700/50" />
              <a
                href={mediaUrl(clip.video_url)}
                download
                className="flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all duration-200"
                title="Download"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ── List Row ── */
const VideoListRow = ({ clip, onOpen, onStudio, onApprove, onReject, isPending }: {
  clip: Clip;
  onOpen: () => void;
  onStudio: () => void;
  onApprove: () => void;
  onReject: () => void;
  isPending: boolean;
}) => (
  <div
    className="group bg-gradient-to-r from-slate-800/70 to-slate-900/70 border border-slate-700/40 rounded-xl p-3 flex items-center gap-4 hover:border-slate-500/50 hover:shadow-lg hover:shadow-black/10 transition-all duration-200 cursor-pointer"
    onClick={onOpen}
  >
    {/* Thumb */}
    <div className="relative h-16 w-28 flex-shrink-0 rounded-lg bg-slate-800/60 overflow-hidden">
      {clip.thumb_url ? (
        <img src={mediaUrl(clip.thumb_url)} alt="" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
      ) : (
        <div className="h-full w-full bg-gradient-to-br from-slate-800 to-blue-900/20 flex items-center justify-center">
          <Film className="h-5 w-5 text-slate-600" />
        </div>
      )}
      <div className="absolute bottom-1 right-1 bg-black/60 backdrop-blur-sm rounded-md px-1.5 py-px">
        <span className="text-[10px] font-mono font-bold text-white">{fmtDuration(clip.duration_sec)}</span>
      </div>
      {/* Play icon on hover for list */}
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <div className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <svg width="10" height="12" viewBox="0 0 16 18" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M15 7.268a2 2 0 0 1 0 3.464L3 17.856A2 2 0 0 1 0 16.124V1.876A2 2 0 0 1 3 .144L15 7.268Z" fill="white"/>
          </svg>
        </div>
      </div>
    </div>

    {/* Info */}
    <div className="flex-1 min-w-0">
      <h3 className="text-sm font-semibold text-slate-100 truncate group-hover:text-blue-400 transition-colors">{clip.title || 'Clip sem título'}</h3>
      <div className="flex items-center gap-3 mt-1.5">
        <span className="text-[11px] text-slate-500 font-medium">{fmtDate(clip.created_at)}</span>
        <StatusBadge status={clip.status} />
      </div>
    </div>

    {/* Score */}
    <div className="flex items-center gap-2.5 pr-2">
      <ScoreRing score={clip.score} size="sm" />
      <div className="hidden sm:block">
        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Score</div>
        <div className="text-sm font-bold text-white">{(clip.score * 100).toFixed(0)}%</div>
      </div>
    </div>

    {/* Actions */}
    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={onStudio}
        className="p-2 rounded-lg text-blue-300 hover:bg-blue-500/10 transition-all duration-200"
        title="Abrir em Postagem"
      >
        <Wand2 className="h-4 w-4" />
      </button>
      {clip.status === 'candidate' && (
        <>
          <button onClick={onApprove} disabled={isPending}
            className="p-2 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-all duration-200 disabled:opacity-30"
            title="Aprovar">
            <Check className="h-4 w-4" />
          </button>
          <button onClick={onReject} disabled={isPending}
            className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-all duration-200 disabled:opacity-30"
            title="Rejeitar">
            <X className="h-4 w-4" />
          </button>
        </>
      )}
      {clip.video_url && (
        <a href={mediaUrl(clip.video_url)} download onClick={(e) => e.stopPropagation()}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all duration-200"
          title="Download">
          <Download className="h-4 w-4" />
        </a>
      )}
    </div>
  </div>
);

/* ══════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════ */
const Clips: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [sp, setSp] = useSearchParams();

  const [page, setPage] = useState<number>(() => Number(sp.get('page') || 1) || 1);
  const [pageSize] = useState<number>(24);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [q, setQ] = useState<string>(() => sp.get('q') || '');
  const [status, setStatus] = useState<string>(() => sp.get('status') || 'all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  const [sort] = useState<{ key: string; dir: string }>({ key: 'score', dir: 'desc' });

  // Keep local state in sync when navigation updates search params (ex: topbar global search).
  useEffect(() => {
    const nextQ = sp.get('q') || '';
    if (nextQ !== q) setQ(nextQ);
  }, [sp.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', String(page));
      if (q) next.set('q', q); else next.delete('q');
      if (status !== 'all') next.set('status', status); else next.delete('status');
      return next;
    });
  }, [page, q, status, setSp]);

  const params = useMemo(() => ({
    page,
    page_size: pageSize,
    sort: `${sort.key}:${sort.dir}`,
    q: q || undefined,
    status: status !== 'all' ? (status as ClipStatus) : undefined,
  }), [page, pageSize, q, status, sort]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['clips', params],
    queryFn: () => api.clips.list(params),
  });

  const rows = data?.data || [];
  const pagination = data?.pagination;
  const totalPages = pagination ? Math.ceil(pagination.total / pagination.page_size) : 1;

  const patchMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ClipStatus }) => api.clips.patch(id, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clips'] });
      pushToast({ kind: 'success', title: 'Clip atualizado' });
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      pushToast({ kind: 'error', title: 'Falha ao atualizar clip', message: apiErr?.message || 'Erro inesperado.' });
    },
  });

  const approve = (c: Clip) => patchMutation.mutate({ id: c.id, status: 'approved' });
  const reject = (c: Clip) => patchMutation.mutate({ id: c.id, status: 'rejected' });
  const openStudio = (c: Clip) => navigate(`/studio?clip=${encodeURIComponent(c.id)}`);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Meus Vídeos</h1>
          <p className="mt-1 text-sm text-slate-400">
            {pagination ? (
              <>
                <span className="text-white font-semibold">{pagination.total}</span> vídeos no total
              </>
            ) : 'Carregando...'}
          </p>
        </div>
        <button
          onClick={() => navigate('/ingests')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-white text-sm font-semibold hover:from-blue-500 hover:to-blue-400 transition-all duration-200 shadow-lg shadow-blue-600/25 hover:shadow-blue-500/30"
        >
          <Plus className="h-4 w-4" />
          Criar Clipe
        </button>
      </div>

      {/* ── Search + Filters + View toggle ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={q}
            onChange={(e) => { setPage(1); setQ(e.target.value); }}
            placeholder="Buscar vídeos..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/50 text-sm text-white placeholder-slate-500 focus:border-blue-500/50 focus:ring-0 transition-colors"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <FilterDropdown label="Plataforma" value={platformFilter} options={platformOptions} onChange={(v) => { setPage(1); setPlatformFilter(v); }} />
          <FilterDropdown label="Status" value={status} options={statusOptions} onChange={(v) => { setPage(1); setStatus(v); }} />
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-1 bg-slate-800/60 border border-slate-700/50 rounded-xl p-1 ml-auto">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
            title="Grade"
          >
            <Grid3X3 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
            title="Lista"
          >
            <LayoutList className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Loading State ── */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
        </div>
      )}

      {/* ── Empty State ── */}
      {!isLoading && rows.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 gap-5">
          <div className="relative">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-800/40 border border-slate-700/40 flex items-center justify-center">
              <Film className="h-9 w-9 text-slate-500" />
            </div>
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center">
              <Plus className="h-3 w-3 text-white" />
            </div>
          </div>
          <div className="text-center">
            <h3 className="text-lg font-semibold text-white">Nenhum vídeo encontrado</h3>
            <p className="text-sm text-slate-400 mt-1.5 max-w-xs">Crie um novo clipe a partir de um ingest ou ajuste seus filtros de busca.</p>
          </div>
          <button
            onClick={() => navigate('/ingests')}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Criar Primeiro Clipe
          </button>
        </div>
      )}

      {/* ── Grid View ── */}
      {!isLoading && rows.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {rows.map((clip) => (
            <VideoCard
              key={clip.id}
              clip={clip}
              onOpen={() => navigate(`/clips/${clip.id}`)}
              onStudio={() => openStudio(clip)}
              onApprove={() => approve(clip)}
              onReject={() => reject(clip)}
              isPending={patchMutation.isPending}
            />
          ))}
        </div>
      )}

      {/* ── List View ── */}
      {!isLoading && rows.length > 0 && viewMode === 'list' && (
        <div className="space-y-2">
          {rows.map((clip) => (
            <VideoListRow
              key={clip.id}
              clip={clip}
              onOpen={() => navigate(`/clips/${clip.id}`)}
              onStudio={() => openStudio(clip)}
              onApprove={() => approve(clip)}
              onReject={() => reject(clip)}
              isPending={patchMutation.isPending}
            />
          ))}
        </div>
      )}

      {/* ── Pagination ── */}
      {pagination && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page <= 1}
            className="p-2 rounded-xl bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-white hover:border-slate-600 transition-colors disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 7) {
              pageNum = i + 1;
            } else if (page <= 4) {
              pageNum = i + 1;
            } else if (page >= totalPages - 3) {
              pageNum = totalPages - 6 + i;
            } else {
              pageNum = page - 3 + i;
            }
            return (
              <button
                key={pageNum}
                onClick={() => setPage(pageNum)}
                className={`w-10 h-10 rounded-xl text-sm font-semibold transition-colors ${
                  pageNum === page
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
                    : 'bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-white hover:border-slate-600'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
            className="p-2 rounded-xl bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-white hover:border-slate-600 transition-colors disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <span className="text-xs text-slate-500 ml-3">
            Página {page} de {totalPages}
          </span>
        </div>
      )}

      {/* ── Error ── */}
      {isError && (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          {getApiError(error)?.message || 'Falha ao carregar vídeos.'}
        </div>
      )}
    </div>
  );
};

export default Clips;
