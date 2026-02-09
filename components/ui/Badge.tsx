import React from 'react';

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

const variantStyles: Record<BadgeVariant, { bg: string; text: string; dot: string }> = {
  success: { bg: 'bg-emerald-500/15 border border-emerald-500/25', text: 'text-emerald-300', dot: 'bg-emerald-400' },
  warning: { bg: 'bg-amber-500/15 border border-amber-500/25', text: 'text-amber-300', dot: 'bg-amber-400' },
  error:   { bg: 'bg-red-500/15 border border-red-500/25', text: 'text-red-300', dot: 'bg-red-400' },
  info:    { bg: 'bg-blue-500/15 border border-blue-500/25', text: 'text-blue-300', dot: 'bg-blue-400' },
  neutral: { bg: 'bg-slate-500/15 border border-slate-500/25', text: 'text-slate-300', dot: 'bg-slate-400' },
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral', className = '' }) => {
  const v = variantStyles[variant];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${v.bg} ${v.text} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${v.dot}`}></span>
      {children}
    </span>
  );
};

// Mapa de tradução
const statusMap: Record<string, string> = {
  // Clips/Jobs
  approved: 'Aprovado',
  rejected: 'Rejeitado',
  candidate: 'Candidato',
  queued: 'Na Fila',
  running: 'Processando',
  failed: 'Falhou',
  done: 'Concluído',
  rendered: 'Renderizado',
  published: 'Publicado',
  publishing: 'Publicando',
  // Accounts/Sources
  connected: 'Conectado',
  disconnected: 'Desconectado',
  error: 'Erro',
  active: 'Ativo',
  inactive: 'Inativo'
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  let variant: BadgeVariant = 'neutral';
  const lowerStatus = status.toLowerCase();
  
  if (['approved', 'done', 'published', 'connected', 'active', 'rendered'].includes(lowerStatus)) {
    variant = 'success';
  } else if (['running', 'candidate', 'publishing'].includes(lowerStatus)) {
    variant = 'info';
  } else if (['failed', 'rejected', 'error', 'disconnected'].includes(lowerStatus)) {
    variant = 'error';
  } else if (['queued', 'inactive'].includes(lowerStatus)) {
    variant = 'warning';
  }

  const label = statusMap[lowerStatus] || status;

  return <Badge variant={variant}>{label}</Badge>;
};
