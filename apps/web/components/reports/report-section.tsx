'use client';

import { Button, EmptyState, ErrorState, LoadingState, Pagination } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { REPORT_PAGE_SIZE } from '../../lib/use-reports-url-state';
import type { ReportView } from './report-view';

export interface ReportSectionProps {
  title: string;
  // The figures, shown only when `status` is `ready`.
  children: ReactNode;
  // Shown under the title in every state.
  note?: string;
  // The section's own setting. It stays in every state.
  controls?: ReactNode;
  // Paged lists only. `totalCount` is undefined until the range has answered.
  pager?: { onPageChange: (page: number) => void; page: number; totalCount: number | undefined };
  status: ReportView<unknown>['status'];
  onRetry: () => Promise<unknown>;
}

// One report's frame: title, then its own loading, error or empty state or
// its figures, then its pager (#43 spec §4.11). A section that fails says so
// here and touches no other.
export function ReportSection({ children, controls, note, onRetry, pager, status, title }: ReportSectionProps) {
  const t = useClensyTranslations('reports');
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pagerRef = useRef<HTMLElement>(null);

  // Paging keeps focus on the button pressed. When that button is disabled,
  // at either end of the list, the browser would drop focus to the top of
  // the document; the section's heading takes it instead.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (focused instanceof HTMLButtonElement && focused.disabled && pagerRef.current?.contains(focused)) {
      headingRef.current?.focus();
    }
  });

  // The pressed button goes away with the state it is in.
  function retry() {
    headingRef.current?.focus();
    // The query reports a repeated failure itself, as `error`.
    onRetry().catch(() => undefined);
  }

  function openFirstPage() {
    headingRef.current?.focus();
    pager?.onPageChange(1);
  }

  const pastEnd = status === 'empty' && pager !== undefined && pager.page > 1;

  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} ref={headingRef} tabIndex={-1} className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          {note ? <p className="mt-1 text-sm text-slate-500">{note}</p> : null}
        </div>
        {controls}
      </div>

      {status === 'loading' ? <LoadingState message={t('section.loading').replace('{section}', () => title)} /> : null}
      {status === 'error' ? (
        <div role="alert">
          <ErrorState message={t('section.error')} onRetry={retry} />
        </div>
      ) : null}
      {status === 'empty' ? (
        <EmptyState
          message={t(pastEnd ? 'section.pastEnd' : 'section.empty')}
          action={
            pastEnd ? (
              <Button type="button" variant="secondary" onClick={openFirstPage}>
                {t('section.firstPage')}
              </Button>
            ) : undefined
          }
        />
      ) : null}
      {status === 'ready' ? children : null}

      {pager?.totalCount !== undefined ? (
        <nav ref={pagerRef} aria-label={t('section.pages').replace('{section}', () => title)}>
          <Pagination
            onPageChange={pager.onPageChange}
            page={pager.page}
            pageSize={REPORT_PAGE_SIZE}
            totalCount={pager.totalCount}
          />
        </nav>
      ) : null}
    </section>
  );
}
