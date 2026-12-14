import React, { useState, useMemo } from 'react';
import { Search, X, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { EmptyState } from './StateViews';

export default function DataTable({
  columns = [], // [{ key, label, sortable, render, align }]
  data = [],
  searchPlaceholder = 'Search records...',
  searchKeys = [],
  filters = null, // optional JSX rendered beside search
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  onRowClick = null,
  externalSearch = null, // optional controlled { value, onChange }
  rowKey = 'id'
}) {
  const [internalSearch, setInternalSearch] = useState('');
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState('asc');

  const searchValue = externalSearch ? externalSearch.value : internalSearch;
  const setSearchValue = externalSearch ? externalSearch.onChange : setInternalSearch;

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const processedRows = useMemo(() => {
    let rows = [...data];

    if (!externalSearch && searchValue.trim() && searchKeys.length > 0) {
      const q = searchValue.trim().toLowerCase();
      rows = rows.filter((row) =>
        searchKeys.some((key) => {
          const val = row[key];
          if (Array.isArray(val)) {
            return val.some((item) => JSON.stringify(item).toLowerCase().includes(q));
          }
          return String(val ?? '').toLowerCase().includes(q);
        })
      );
    }

    if (sortKey) {
      rows.sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc'
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
    }

    return rows;
  }, [data, externalSearch, searchValue, searchKeys, sortKey, sortDir]);

  return (
    <div className="rounded-3xl bg-slate-900/75 border border-slate-800/80 backdrop-blur-md overflow-hidden">
      {/* Toolbar */}
      {(searchKeys.length > 0 || externalSearch || filters) && (
        <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {(searchKeys.length > 0 || externalSearch) && (
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label={searchPlaceholder}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:border-purple-500"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => setSearchValue('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 rounded-sm"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          {filters && <div className="flex flex-wrap items-center gap-2.5">{filters}</div>}
        </div>
      )}

      {/* Table or Empty State */}
      {processedRows.length === 0 ? (
        <div className="p-6">
          <EmptyState
            title={searchValue.trim() ? `No results for "${searchValue.trim()}"` : emptyTitle}
            description={
              searchValue.trim()
                ? "Try another keyword or clear your search to see all records."
                : emptyDescription
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={
                      sortKey === col.key
                        ? sortDir === 'asc' ? 'ascending' : 'descending'
                        : col.sortable ? 'none' : undefined
                    }
                    className={`px-4 py-3.5 whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        aria-label={`Sort by ${col.label}${
                          sortKey === col.key
                            ? sortDir === 'asc' ? ', currently ascending' : ', currently descending'
                            : ''
                        }`}
                        onClick={() => handleSort(col.key)}
                        className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                      >
                        <span>{col.label}</span>
                        {sortKey === col.key ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-purple-400" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-purple-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-600" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {processedRows.map((row, idx) => (
                <tr
                  key={row[rowKey] ?? idx}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-purple-950/20' : 'hover:bg-slate-800/30'
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3.5 text-slate-200 align-middle ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
