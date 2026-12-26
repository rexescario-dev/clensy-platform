'use client';

import {
  useCurrentAdminQuery,
  usePromotionsQuery,
  useServicesQuery,
  type PromotionRowFragment,
} from '@clensy/client';
import { Button, DataTable, Input, Label, PageHeader, StatusBadge } from '@clensy/ui';
import type { DataTableColumn, DataTableSortState } from '@clensy/ui';
import {
  PROMOTION_DERIVED_STATE_LABEL_KEYS,
  PROMOTION_DERIVED_STATE_TONE,
  PROMOTION_STATUSES,
  canManagePromotions,
  formatPromotionUses,
  promotionDiscountLabel,
  useClensyTranslations,
  type PromotionStatus,
} from '@clensy/web';
import { useEffect, useState, type ReactNode } from 'react';
import { PromotionFormDialog } from '../../../components/promotions/promotion-form-dialog';
import { PromotionStatusDialog } from '../../../components/promotions/promotion-status-dialog';
import { formatMinorUnits } from '../../../lib/format-price';
import { formatManilaDateTime } from '../../../lib/manila-time';
import { promotionListFilter, promotionListSorting, type PromotionListFilters } from '../../../lib/promotions-page';

type Translate = (key: string) => string;

// `DataTable<T>` needs an index signature.
type PromotionRow = PromotionRowFragment & Record<string, unknown>;

const PAGE_SIZE = 20;
// Typing in a text filter waits this long before the list reloads.
const FILTER_DELAY_MS = 300;
const SELECT_CLASS =
  'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400';

// The `/app/promotions` page (#40 spec §4.9, §4.12): a server-paged list of
// the tenant's promotions, filtered by name, code and the stored status and
// sorted by name, start or creation. `TENANT_OWNER` and `OPS_MANAGER` get
// Create and Edit (a `FormDialog`) and Deactivate / Reactivate (a
// `ConfirmDialog`). Dates are shown in Asia/Manila whatever the browser's
// time zone. Showing the actions is presentation only: the API decides.
export default function PromotionsPage() {
  const t = useClensyTranslations('promotions');
  const { data: adminData } = useCurrentAdminQuery();
  const canManage = canManagePromotions(adminData?.currentAdmin.role);

  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<DataTableSortState | null>(null);
  const [nameText, setNameText] = useState('');
  const [codeText, setCodeText] = useState('');
  const [status, setStatus] = useState<PromotionStatus | ''>('');
  const [typed, setTyped] = useState({ code: '', name: '' });
  useEffect(() => {
    const timer = setTimeout(() => setTyped({ code: codeText, name: nameText }), FILTER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [codeText, nameText]);
  // A new filter starts at the first page.
  useEffect(() => setPage(1), [typed, status]);
  const filters: PromotionListFilters = { code: typed.code, name: typed.name, status };

  const { data, error, loading, refetch } = usePromotionsQuery({
    fetchPolicy: 'network-only',
    variables: {
      filter: promotionListFilter(filters),
      paging: { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
      sorting: promotionListSorting(sort),
    },
  });
  // The service choices of the form; only a manager opens it.
  const { data: servicesData } = useServicesQuery({ skip: !canManage, variables: { paging: { limit: 100 } } });
  const services = (servicesData?.services.nodes ?? []).map((service) => ({ id: service.id, name: service.name }));

  // A new object per opening, so the dialog starts from stored values.
  const [formSession, setFormSession] = useState<{ promotion: PromotionRowFragment | null } | null>(null);
  const [statusTarget, setStatusTarget] = useState<PromotionRowFragment | null>(null);

  const rows = (data?.promotions.nodes ?? []) as PromotionRow[];
  const filtered = filters.code.trim() !== '' || filters.name.trim() !== '' || filters.status !== '';
  const actions = (row: PromotionRow) => (
    <RowActions row={row} t={t} onEdit={() => setFormSession({ promotion: row })} onStatus={() => setStatusTarget(row)} />
  );

  const columns: DataTableColumn<PromotionRow>[] = [
    {
      header: t('columns.name'),
      key: 'name',
      render: (row) => <span className="font-medium text-slate-900">{row.name}</span>,
      sortable: true,
    },
    {
      header: t('columns.code'),
      key: 'code',
      render: (row) => (row.code ? <span className="font-mono text-xs">{row.code}</span> : t('list.noCode')),
    },
    { header: t('columns.discount'), key: 'discount', render: (row) => promotionDiscountLabel(row, t, formatMinorUnits) },
    { header: t('columns.window'), key: 'startsAt', render: (row) => <WindowCell row={row} t={t} />, sortable: true },
    {
      header: t('columns.state'),
      key: 'derivedState',
      render: (row) => (
        <StatusBadge
          label={t(PROMOTION_DERIVED_STATE_LABEL_KEYS[row.derivedState])}
          tone={PROMOTION_DERIVED_STATE_TONE[row.derivedState]}
        />
      ),
    },
    { header: t('columns.uses'), key: 'uses', render: (row) => formatPromotionUses(row.redemptionCount, row.usageLimit) },
    { header: t('columns.created'), key: 'createdAt', render: (row) => formatManilaDateTime(row.createdAt as string), sortable: true },
    ...(canManage ? [{ header: t('columns.actions'), key: 'actions', render: actions }] : []),
  ];

  const toolbar = (
    <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex min-w-0 flex-col gap-1 sm:w-56">
        <Label htmlFor="promotion-name-filter">{t('filters.name')}</Label>
        <Input
          id="promotion-name-filter"
          type="search"
          value={nameText}
          onChange={(event) => setNameText(event.currentTarget.value)}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1 sm:w-40">
        <Label htmlFor="promotion-code-filter">{t('filters.code')}</Label>
        <Input
          id="promotion-code-filter"
          type="search"
          autoCapitalize="characters"
          value={codeText}
          onChange={(event) => setCodeText(event.currentTarget.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="promotion-status-filter">{t('filters.status')}</Label>
        <select
          id="promotion-status-filter"
          className={SELECT_CLASS}
          value={status}
          onChange={(event) => setStatus(event.currentTarget.value as PromotionStatus | '')}
        >
          <option value="">{t('filters.all')}</option>
          {PROMOTION_STATUSES.map((option) => (
            <option key={option} value={option}>
              {t(`status.${option}`)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t('page.title')}
        description={t('page.description')}
        actions={
          canManage ? (
            <Button type="button" onClick={() => setFormSession({ promotion: null })}>
              {t('actions.create')}
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        emptyMessage={t(filtered ? 'list.emptyFiltered' : 'list.empty')}
        loading={loading}
        error={error ? t('list.error') : undefined}
        sort={sort}
        toolbar={toolbar}
        mobileRow={(row) => <MobileRow actions={canManage ? actions(row) : null} row={row} t={t} />}
        pagination={{ onPageChange: setPage, page, pageSize: PAGE_SIZE, totalCount: data?.promotions.totalCount ?? 0 }}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
      />

      {formSession ? (
        <PromotionFormDialog
          promotion={formSession.promotion}
          services={services}
          onClose={() => setFormSession(null)}
          onSaved={() => refetch()}
        />
      ) : null}

      {statusTarget ? (
        <PromotionStatusDialog promotion={statusTarget} onClose={() => setStatusTarget(null)} onDone={() => refetch()} />
      ) : null}
    </div>
  );
}

// "Jan 15, 2027, 11:30 PM – No end", in Asia/Manila.
function promotionWindow(row: PromotionRowFragment, t: Translate): string {
  return t('list.window')
    .replace('{start}', () => formatManilaDateTime(row.startsAt as string))
    .replace('{end}', () => (row.endsAt ? formatManilaDateTime(row.endsAt as string) : t('list.noEnd')));
}

// The window on two lines in the table (the cells do not wrap by default),
// each date kept whole: "Jan 15, 2027, 11:30 PM –" over "No end".
function WindowCell({ row, t }: { row: PromotionRowFragment; t: Translate }) {
  const values: Record<string, string> = {
    '{end}': row.endsAt ? formatManilaDateTime(row.endsAt as string) : t('list.noEnd'),
    '{start}': formatManilaDateTime(row.startsAt as string),
  };
  return (
    <span className="inline-block max-w-[12rem] whitespace-normal">
      {t('list.window')
        .split(/(\{start\}|\{end\})/)
        .map((part, index) =>
          part in values ? (
            <span key={index} className="whitespace-nowrap">
              {values[part]}
            </span>
          ) : (
            part
          ),
        )}
    </span>
  );
}

function MobileRow({ actions, row, t }: { actions: ReactNode; row: PromotionRow; t: Translate }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-slate-200 p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="font-mono text-xs text-slate-600">{row.code ?? t('list.noCode')}</p>
        </div>
        <StatusBadge
          label={t(PROMOTION_DERIVED_STATE_LABEL_KEYS[row.derivedState])}
          tone={PROMOTION_DERIVED_STATE_TONE[row.derivedState]}
        />
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        <dt className="text-slate-500">{t('columns.discount')}</dt>
        <dd className="text-slate-900">{promotionDiscountLabel(row, t, formatMinorUnits)}</dd>
        <dt className="text-slate-500">{t('columns.uses')}</dt>
        <dd className="text-slate-900">{formatPromotionUses(row.redemptionCount, row.usageLimit)}</dd>
        <dt className="text-slate-500">{t('columns.window')}</dt>
        <dd className="text-slate-900">{promotionWindow(row, t)}</dd>
      </dl>
      {actions}
    </div>
  );
}

function RowActions({
  onEdit,
  onStatus,
  row,
  t,
}: {
  onEdit: () => void;
  onStatus: () => void;
  row: PromotionRowFragment;
  t: Translate;
}) {
  return (
    <div className="flex flex-nowrap gap-2">
      <Button type="button" variant="secondary" size="sm" aria-label={`${t('actions.edit')} ${row.name}`} onClick={onEdit}>
        {t('actions.edit')}
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        aria-label={`${t(row.status === 'ACTIVE' ? 'actions.deactivate' : 'actions.reactivate')} ${row.name}`}
        onClick={onStatus}
      >
        {t(row.status === 'ACTIVE' ? 'actions.deactivate' : 'actions.reactivate')}
      </Button>
    </div>
  );
}
