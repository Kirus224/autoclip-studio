import React, { useEffect, useMemo, useRef, useState } from 'react';

const fmtTime = (sec: number) => {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
};

interface ClipPlayerProps {
  src?: string;
  poster?: string;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  enableHotkeys?: boolean;
  className?: string;
  aspect?: '16:9' | '9:16' | string;
  onTimeUpdate?: (sec: number) => void;
}

const ClipPlayer: React.FC<ClipPlayerProps> = ({
  src,
  poster,
  autoPlay,
  loop,
  muted,
  enableHotkeys,
  className = '',
  aspect = '16:9',
  onTimeUpdate,
}) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(!!muted);

  useEffect(() => {
    setIsMuted(!!muted);
    if (ref.current) ref.current.muted = !!muted;
  }, [muted]);

  useEffect(() => {
    if (!enableHotkeys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as any)?.isContentEditable) return;
      const v = ref.current;
      if (!v) return;

      if (e.key === ' ') {
        e.preventDefault();
        v.paused ? v.play() : v.pause();
      } else if (e.key.toLowerCase() === 'm') {
        v.muted = !v.muted;
        setIsMuted(v.muted);
      } else if (e.key === 'ArrowLeft') {
        v.currentTime = Math.max(0, v.currentTime - 5);
      } else if (e.key === 'ArrowRight') {
        v.currentTime = Math.min(v.duration || v.currentTime + 5, v.currentTime + 5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enableHotkeys]);

  const overlay = useMemo(() => `${fmtTime(current)} / ${duration ? fmtTime(duration) : '--:--'}${isMuted ? ' (muted)' : ''}`, [current, duration, isMuted]);

  const aspectClass =
    aspect === '9:16' ? 'aspect-[9/16]' :
    aspect === '16:9' ? 'aspect-video' :
    (aspect ? String(aspect) : 'aspect-video');

  return (
    <div className={`relative bg-black border border-slate-200 dark:border-slate-800 rounded-[6px] overflow-hidden ${aspectClass} ${className}`}>
      <div className="absolute top-2 left-2 z-10 text-[11px] font-mono text-white/90 bg-black/50 px-2 py-1 rounded-[4px] border border-white/10">
        {overlay}
      </div>
      {!src ? (
        <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm">Sem video.</div>
      ) : (
        <video
          ref={ref}
          src={src}
          poster={poster}
          className="w-full h-full object-contain"
          controls
          autoPlay={autoPlay}
          loop={loop}
          muted={isMuted}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDuration(v.duration || 0);
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setCurrent(v.currentTime || 0);
            onTimeUpdate?.(v.currentTime || 0);
          }}
        />
      )}
    </div>
  );
};

export default ClipPlayer;
