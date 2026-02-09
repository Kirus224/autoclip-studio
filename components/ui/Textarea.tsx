import React from 'react';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea: React.FC<TextareaProps> = ({ label, hint, error, className = '', id, ...props }) => {
  const textareaId = id || props.name || undefined;
  const describedBy = hint || error ? `${textareaId || 'textarea'}_help` : undefined;

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={textareaId} className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </label>
      ) : null}
      <textarea
        id={textareaId}
        className={`w-full px-3 py-2 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 border border-slate-300 dark:border-slate-800 rounded-[4px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:border-blue-500 ${error ? 'border-red-400 focus-visible:ring-red-500/30' : ''} ${className}`}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...props}
      />
      {hint || error ? (
        <div id={describedBy} className={`text-[11px] ${error ? 'text-red-600' : 'text-slate-500 dark:text-slate-400'}`}>
          {error || hint}
        </div>
      ) : null}
    </div>
  );
};

