import React from 'react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
}

export const Select: React.FC<SelectProps> = ({ label, hint, error, options, className = '', id, ...props }) => {
  const selectId = id || props.name || undefined;
  const describedBy = hint || error ? `${selectId || 'select'}_help` : undefined;

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={selectId} className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        className={`w-full h-10 px-3 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 border border-slate-300 dark:border-slate-800 rounded-[4px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:border-blue-500 ${error ? 'border-red-400 focus-visible:ring-red-500/30' : ''} ${className}`}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint || error ? (
        <div id={describedBy} className={`text-[11px] ${error ? 'text-red-600' : 'text-slate-500 dark:text-slate-400'}`}>
          {error || hint}
        </div>
      ) : null}
    </div>
  );
};

