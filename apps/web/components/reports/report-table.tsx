import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import type { ReactNode } from 'react';

export interface ReportColumn<R> {
  key: string;
  header: string;
  // Text columns read from the left; figures line up on the right.
  text?: boolean;
  render: (row: R) => ReactNode;
}

export interface ReportTableProps<R> {
  // The table's accessible name.
  label: string;
  // The first column names the row.
  columns: readonly [ReportColumn<R>, ...ReportColumn<R>[]];
  rows: readonly R[];
  rowKey: (row: R) => string;
}

// More rows than this scroll inside their own box, so a year by day does not
// push every other report off the page.
const MAX_OPEN_ROWS = 31;

// A read-only table, with the same rows as cards at phone width, the
// `DataTable` pattern. Not `DataTable` itself: that has no way to name the
// table or its rows for a screen reader.
export function ReportTable<R>({ columns, label, rowKey, rows }: ReportTableProps<R>) {
  const t = useClensyTranslations('reports');
  const [nameColumn, ...figureColumns] = columns;
  const scrolls = rows.length > MAX_OPEN_ROWS;

  return (
    <div
      className={scrolls ? 'max-h-[32rem] overflow-y-auto' : undefined}
      {...(scrolls ? { 'aria-label': t('table.scroll').replace('{table}', () => label), role: 'region', tabIndex: 0 } : {})}
    >
      <div className="hidden sm:block">
        <Table aria-label={label}>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} scope="col" className={column.text ? undefined : 'text-right'}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)}>
                <TableHead scope="row">{nameColumn.render(row)}</TableHead>
                {figureColumns.map((column) => (
                  <TableCell key={column.key} className={column.text ? undefined : 'text-right tabular-nums'}>
                    {column.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul aria-label={label} className="flex flex-col gap-2 sm:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-md border border-slate-200 p-3 text-sm">
            <p className="font-medium break-words text-slate-900">{nameColumn.render(row)}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
              {figureColumns.map((column) => (
                <div key={column.key} className="contents">
                  <dt className="text-slate-500">{column.header}</dt>
                  <dd className="text-right tabular-nums text-slate-900">{column.render(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
