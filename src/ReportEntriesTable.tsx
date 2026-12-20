import { useId, useMemo, useState } from 'react';
import {
  flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import { tr } from './i18n';
import { day, fmt, type Log } from './model';
import type { ReportColumn } from './ReportFeatures';

type EntryStatus = 'all' | 'logged' | 'draft';

export function ReportEntriesTable({ logs, columns, loading, failed, exportFiltered, openIssue }: {
  logs: Log[];
  columns: ReportColumn[];
  loading: boolean;
  failed: boolean;
  exportFiltered: (entries: Log[]) => void;
  openIssue: (key: string) => void;
}) {
  const headingId = useId();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<EntryStatus>('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const visibleSorting = useMemo(
    () => sorting.filter(({ id }) => columns.some((column) => column === id)),
    [sorting, columns],
  );
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((entry) =>
      (status === 'all' || entry.synced === (status === 'logged')) &&
      (!query || [entry.key, entry.title, entry.note].some((value) => value.toLowerCase().includes(query))),
    );
  }, [logs, search, status]);
  const definitions: Record<ReportColumn, ColumnDef<Log>> = {
    date: { id: 'date', accessorKey: 'start', header: tr('calendar:day'), sortingFn: 'basic', cell: ({ row }) => day(row.original.start) },
    issue: { id: 'issue', accessorKey: 'key', header: tr('ticket:issues'), cell: ({ row }) => row.original.key
      ? <button type="button" className="plain" onClick={() => openIssue(row.original.key)}>{row.original.key}</button>
      : '-' },
    summary: { id: 'summary', accessorKey: 'title', header: tr('ticket:summary'), cell: ({ row }) => row.original.title || '-' },
    duration: { id: 'duration', accessorKey: 'seconds', header: tr('worklog:duration'), sortingFn: 'basic', cell: ({ row }) => fmt(row.original.seconds) },
    note: { id: 'note', accessorKey: 'note', header: tr('worklog:note'), enableSorting: false, cell: ({ row }) => row.original.note || '-' },
    status: { id: 'status', accessorFn: (entry) => Number(entry.synced), header: tr('ticket:status'), sortingFn: 'basic', cell: ({ row }) => tr(row.original.synced ? 'worklog:logged' : 'worklog:draft') },
  };
  const table = useReactTable({
    data: filtered,
    columns: columns.map((column) => definitions[column]),
    state: { sorting: visibleSorting },
    initialState: { pagination: { pageIndex: 0, pageSize: 25 } },
    onSortingChange: setSorting,
    enableMultiSort: false,
    sortDescFirst: false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  const available = !loading && !failed;
  const { logged, draft } = filtered.reduce((totals, entry) => {
    totals[entry.synced ? 'logged' : 'draft'] += entry.seconds;
    return totals;
  }, { logged: 0, draft: 0 });
  const { pageIndex } = table.getState().pagination;
  const pageCount = table.getPageCount();
  const message = loading ? tr('report:loading') : failed ? tr('worklog:failed') : !filtered.length ? tr('report:entriesNoMatches') : '';

  return (
    <section className="workspace-card report-section report-entries" aria-labelledby={headingId}>
      <h2 id={headingId}>{tr('report:entries')}</h2>
      <div className="report-entries-tools">
        <label>
          {tr('report:entriesSearch')}
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label>
          {tr('ticket:status')}
          <select value={status} onChange={(event) => setStatus(event.target.value as EntryStatus)}>
            <option value="all">{tr('report:entriesAllStatuses')}</option>
            <option value="logged">{tr('worklog:logged')}</option>
            <option value="draft">{tr('worklog:draft')}</option>
          </select>
        </label>
      </div>
      <div className="report-entries-results">
        <p className="muted" role="status">{message || (
          <>{tr('report:entriesMatches')}: {filtered.length} · {tr('worklog:logged')}: {fmt(logged)} · {tr('worklog:draft')}: {fmt(draft)}</>
        )}</p>
        <button type="button" className="button button-secondary"
          disabled={!available || !filtered.length || !columns.length}
          onClick={() => exportFiltered(table.getPrePaginationRowModel().rows.map(({ original }) => original))}
        >
          <Download aria-hidden="true" />{tr('report:entriesExportFiltered')}
        </button>
      </div>
      {available && filtered.length > 0 && (columns.length ? (
        <>
          <div className="report-table-scroll" tabIndex={0} role="region" aria-labelledby={headingId}>
            <table>
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const direction = header.column.getIsSorted();
                      const title = flexRender(header.column.columnDef.header, header.getContext());
                      const SortIcon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
                      return (
                        <th key={header.id} scope="col" aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}>
                          {header.column.getCanSort() ? (
                            <button type="button" className="plain report-entry-sort" onClick={header.column.getToggleSortingHandler()}>
                              {title}<SortIcon aria-hidden="true" />
                            </button>
                          ) : title}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} data-column={cell.column.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pageCount > 1 && (
            <nav className="report-entries-pages" aria-label={tr('report:entriesPagination')}>
              <button type="button" className="button button-secondary" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
                {tr('report:entriesPrevious')}
              </button>
              <span>{tr('report:entriesPage')} {pageIndex + 1} / {pageCount}</span>
              <button type="button" className="button button-secondary" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
                {tr('report:entriesNext')}
              </button>
            </nav>
          )}
        </>
      ) : <p className="muted">{tr('report:entriesNoColumns')}</p>)}
    </section>
  );
}
