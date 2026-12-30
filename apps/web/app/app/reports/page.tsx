'use client';

import { useCurrentAdminQuery } from '@clensy/client';
import { LoadingState, PageHeader } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { Suspense } from 'react';
import { CustomerActivitySection } from '../../../components/reports/customer-activity-section';
import { CustomerRankingSection } from '../../../components/reports/customer-ranking-section';
import { DeliveriesSection } from '../../../components/reports/deliveries-section';
import { PaymentMethodsSection } from '../../../components/reports/payment-methods-section';
import { PeriodSummarySection } from '../../../components/reports/period-summary-section';
import { PromotionUsageSection } from '../../../components/reports/promotion-usage-section';
import { ReceivablesSection } from '../../../components/reports/receivables-section';
import { formatReportDates } from '../../../components/reports/report-dates';
import { ReportRangeControls } from '../../../components/reports/report-range-controls';
import { ServiceUsageSection } from '../../../components/reports/service-usage-section';
import { canViewPath } from '../../../lib/nav-groups';
import {
  useReportsUrlState,
  withReportGranularity,
  withReportPage,
  withReportRange,
  withReportRankingOrder,
  type ReportPageKey,
} from '../../../lib/use-reports-url-state';

export default function ReportsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ReportsPageContent />
    </Suspense>
  );
}

// The `/app/reports` page (#43 spec §4.11). Its state is the URL's, held once
// here: every `setState` is something the user did, and writes the dates
// (owner decision, 2026-12-30), so none may run from an effect. Each section
// below sends its own request and fails alone.
function ReportsPageContent() {
  const t = useClensyTranslations('reports');
  const { selectPreset, setState, state } = useReportsUrlState();
  const { data: adminData } = useCurrentAdminQuery();
  const principal = adminData?.currentAdmin;
  const { range } = state;

  const openPage = (key: ReportPageKey) => (page: number) => setState((current) => withReportPage(current, key, page));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader title={t('page.title')} description={t('page.asRecordedNow')} />
        <ReportRangeControls
          range={range}
          onPreset={selectPreset}
          onRange={(next) => setState((current) => withReportRange(current, next))}
        />
        <p aria-live="polite" className="text-sm font-medium text-slate-700">
          {t('page.showing').replace('{dates}', () => formatReportDates(range, t('range.dates')))}
        </p>
      </div>

      <PeriodSummarySection
        range={range}
        granularity={state.granularity}
        onGranularityChange={(granularity) => setState((current) => withReportGranularity(current, granularity))}
      />
      <PaymentMethodsSection range={range} />
      <ReceivablesSection range={range} />
      <ServiceUsageSection range={range} page={state.usagePage} onPageChange={openPage('usagePage')} />
      <PromotionUsageSection range={range} page={state.promotionPage} onPageChange={openPage('promotionPage')} />
      <CustomerActivitySection range={range} />
      <CustomerRankingSection
        range={range}
        order={state.rankingOrder}
        page={state.customerPage}
        linkCustomers={principal ? canViewPath(principal, '/app/customers') : false}
        onOrderChange={(order) => setState((current) => withReportRankingOrder(current, order))}
        onPageChange={openPage('customerPage')}
      />
      <DeliveriesSection range={range} />
    </div>
  );
}
