'use client';

import { useCustomerLoyaltyQuery } from '@clensy/client';
import { ErrorState, LoadingState } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { resolvedQueryData } from '../../lib/laundry-order-page';

// The customer drawer's loyalty figures (#41; Customer History & Loyalty
// spec §4.7). Informational only. It owns its query, as the balance does.
// 0 and ₱0.00 are ordinary figures, not an empty state (§4.4 rule 6).
export function CustomerLoyaltySection({ customerId }: { customerId: string }) {
  const t = useClensyTranslations('customers');
  const query = useCustomerLoyaltyQuery({ fetchPolicy: 'network-only', variables: { customerId } });
  const loyalty = resolvedQueryData(query)?.customerLoyalty;

  return (
    <section aria-label={t('loyalty.title')}>
      <h3 className="mb-4 text-sm font-semibold text-slate-900">{t('loyalty.title')}</h3>
      {query.loading ? (
        <LoadingState />
      ) : !loyalty ? (
        <ErrorState message={t('loyalty.error')} />
      ) : (
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-600">{t('loyalty.paidTransactions')}</dt>
            <dd className="font-medium text-slate-900">{loyalty.paidTransactionCount}</dd>
          </div>
          <div>
            <dt className="text-slate-600">{t('loyalty.lifetimeSpend')}</dt>
            <dd className="font-medium text-slate-900">{formatMinorUnits(loyalty.lifetimeSpendMinorUnits)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
