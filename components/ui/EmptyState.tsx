import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}

const EmptyState: React.FC<EmptyStateProps> = ({ title, description, icon: Icon, action }) => {
  return (
    <div className="p-10 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-[6px]">
      {Icon ? (
        <div className="mx-auto mb-4 h-12 w-12 rounded-[8px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <Icon className="h-6 w-6 text-slate-400" />
        </div>
      ) : null}
      <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</div>
      {description ? <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{description}</div> : null}
      {action ? <div className="mt-5 flex items-center justify-center">{action}</div> : null}
    </div>
  );
};

export default EmptyState;

