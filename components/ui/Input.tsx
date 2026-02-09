import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, hint, error, className = '', id, ...props }) => {
  const inputId = id || props.name || undefined;
  const describedBy = hint || error ? `${inputId || 'input'}_help` : undefined;

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`w-full h-10 px-3 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 border border-slate-300 dark:border-slate-800 rounded-[4px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:border-blue-500 ${error ? 'border-red-400 focus-visible:ring-red-500/30' : ''} ${className}`}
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

