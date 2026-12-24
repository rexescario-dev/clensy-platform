'use client';

import { useCustomerBalanceQuery } from '@clensy/client';
import { ErrorState, LoadingState } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { resolvedQueryData } from '../../lib/laundry-order-page';

// The customer drawer's balance (#41; Customer History & Loyalty spec §4.7).
// It owns its query, so its failure touches nothing else in the drawer, and
// `network-only` reads fresh figures on every opening. The credit is never
// netted against the outstanding amount, and shows only when there is one.
export function CustomerBalanceSection({ customerId }: { customerId: string }) {
  const t = useClensyTranslations('customers');
  const query = useCustomerBalanceQuery({ fetchPolicy: 'network-only', variables: { customerId } });
  const balance = resolvedQueryData(query)?.customerBalance;

  return (
    <section aria-label={t('balance.title')}>
      <h3 className="mb-4 text-sm font-semibold text-slate-900">{t('balance.title')}</h3>
      {query.loading ? (
        <LoadingState />
      ) : !balance ? (
        <ErrorState message={t('balance.error')} />
      ) : (
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-600">{t('balance.outstanding')}</dt>
            <dd className="font-medium text-slate-900">{formatMinorUnits(balance.outstandingMinorUnits)}</dd>
          </div>
          {balance.creditMinorUnits > 0 ? (
            <div>
              <dt className="text-slate-600">{t('balance.credit')}</dt>
              <dd className="font-medium text-slate-900">{formatMinorUnits(balance.creditMinorUnits)}</dd>
            </div>
          ) : null}
        </dl>
      )}
    </section>
  );
}
