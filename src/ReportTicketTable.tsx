import { createPaginatedRowModel, createSortedRowModel, flexRender, rowPaginationFeature, rowSortingFeature, tableFeatures } from '@tanstack/react-table';
import { useTable } from '@tanstack/react-table';
import { tr } from './i18n';
import { fmt } from './model';

type TicketRow = { key: string; title: string; seconds: number; estimate: number; spent: number };
const features = tableFeatures({ rowSortingFeature, rowPaginationFeature, sortedRowModel: createSortedRowModel(), paginatedRowModel: createPaginatedRowModel() });

export function ReportTicketTable({ rows }: { rows: TicketRow[] }) {
  const columns = [
    { accessorKey: 'key', header: () => tr('ticket:issues'), cell: ({ row }: any) => <><strong>{row.original.key}</strong><br />{row.original.title}</> },
    { accessorKey: 'seconds', header: () => tr('report:periodTime'), cell: ({ getValue }: any) => fmt(getValue()) },
    { accessorKey: 'estimate', header: () => tr('ticket:original'), cell: ({ getValue }: any) => getValue() ? fmt(getValue()) : '-' },
    { accessorKey: 'spent', header: () => tr('ticket:spent'), cell: ({ getValue }: any) => getValue() ? fmt(getValue()) : '-' },
    { id: 'progress', accessorFn: (row: TicketRow) => row.estimate ? row.spent / row.estimate : -1, header: () => tr('report:estimateProgress'), cell: ({ row }: any) => row.original.estimate ? `${Math.round(row.original.spent / row.original.estimate * 100)}%` : '-' },
  ];
  const table = useTable({ features, data: rows, columns, initialState: { pagination: { pageIndex: 0, pageSize: 10 }, sorting: [{ id: 'seconds', desc: true }] } });
  return <>
    <div className="report-table-scroll"><table><thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>{group.headers.map((header) => <th key={header.id}><button className="plain" onClick={() => header.column.toggleSorting(header.column.getIsSorted() === 'asc')} aria-label={`${header.column.id}: ${tr('report:sort')}`}>{flexRender(header.column.columnDef.header, header.getContext())}{header.column.getIsSorted() === 'asc' ? ' ↑' : header.column.getIsSorted() === 'desc' ? ' ↓' : ''}</button></th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map((row) => <tr key={row.id}>{row.getAllCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}{!rows.length && <tr><td colSpan={5} className="muted">—</td></tr>}</tbody></table></div>
    {rows.length > 10 && <div className="row report-pagination"><button className="button button-secondary" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>{tr('report:previousPage')}</button><span>{tr('report:page')} {table.state.pagination.pageIndex + 1} / {table.getPageCount()}</span><button className="button button-secondary" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>{tr('report:nextPage')}</button></div>}
  </>;
}
