import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react';

export type SortDir = 'asc' | 'desc';

export interface SortState {
  key: string;
  dir: SortDir;
}

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  sortable?: boolean;
  sortKey?: string;
  className?: string;
  cell?: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: React.ReactNode;
  sort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export const DataTable = <T,>({
  data,
  columns,
  rowKey,
  loading,
  empty,
  sort,
  onSortChange,
  page,
  pageSize,
  total,
  onPageChange,
}: DataTableProps<T>) => {
  const showPagination = typeof page === 'number' && typeof pageSize === 'number' && typeof total === 'number' && !!onPageChange;
  const totalPages = showPagination ? Math.max(1, Math.ceil(total! / pageSize!)) : 1;

  const onToggleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable || !onSortChange) return;
    const key = col.sortKey || col.key;
    if (!sort || sort.key !== key) return onSortChange({ key, dir: 'asc' });
    if (sort.dir === 'asc') return onSortChange({ key, dir: 'desc' });
    return onSortChange(null);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[6px] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50/60 dark:bg-slate-950/40">
            <tr>
              {columns.map((col) => {
                const colKey = col.sortKey || col.key;
                const isSorted = !!sort && sort.key === colKey;
                const sortLabel = isSorted ? (sort!.dir === 'asc' ? 'ascendente' : 'descendente') : 'nenhum';

                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 ${col.className || ''}`}
                  >
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => onToggleSort(col)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                        aria-label={`Ordenar por ${typeof col.header === 'string' ? col.header : col.key} (${sortLabel})`}
                      >
                        <span>{col.header}</span>
                        <ChevronsUpDown className={`h-3.5 w-3.5 ${isSorted ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'}`} />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loading ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <tr key={`sk_${idx}`} className="animate-pulse">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3">
                      <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded-[4px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10">
                  {empty || <div className="text-sm text-slate-500 dark:text-slate-400 text-center">Nenhum resultado.</div>}
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={rowKey(row)} className="hover:bg-slate-50/70 dark:hover:bg-white/5 transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-4 py-3 text-sm text-slate-700 dark:text-slate-200 ${col.className || ''}`}>
                      {col.cell ? col.cell(row) : (row as any)[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showPagination ? (
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Pagina <span className="font-semibold text-slate-900 dark:text-slate-100">{page}</span> de{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">{totalPages}</span> ({total} itens)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40"
              onClick={() => onPageChange!(clamp(page! - 1, 1, totalPages))}
              disabled={page! <= 1}
              aria-label="Pagina anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40"
              onClick={() => onPageChange!(clamp(page! + 1, 1, totalPages))}
              disabled={page! >= totalPages}
              aria-label="Proxima pagina"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

