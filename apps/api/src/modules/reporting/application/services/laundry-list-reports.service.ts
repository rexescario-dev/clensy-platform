import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BilledAmountsReader } from '../../../billing/application/services/billed-amounts-reader';
import { CustomerNamesReader } from '../../../customers/application/services/customer-names-reader';
import { LaundryActivityReader } from '../../../laundry/application/services/laundry-activity-reader';
import { PaymentSumsReader } from '../../../payments/application/services/payment-sums-reader';
import { AppliedPromotionReader } from '../../../promotions/application/services/applied-promotion-reader';
import {
  buildCustomerRanking,
  compareCustomerRanking,
  type CustomerRankingRow,
  LaundryCustomerRankingOrder,
} from '../../domain/customer-ranking';
import {
  buildPromotionUsage,
  comparePromotionUsage,
  type PromotionUsageRow,
} from '../../domain/promotion-usage';
import {
  orderedPage,
  type ReportList,
  type ReportPage,
} from '../../domain/report-page';
import type { ReportRange } from '../../domain/report-range';
import {
  compareServiceUsage,
  type ServiceUsageRow,
} from '../../domain/service-usage';

// The three laundry reports that are paged lists (Laundry reporting spec
// §4.6–§4.8). The owning modules calculate; this merges their figures in
// memory, orders the whole set and cuts it to the page (§4.10). `manager`
// comes from `ReportSnapshot.runAll`, and its one connection runs one query
// at a time, so the readers are awaited in turn.
@Injectable()
export class LaundryListReportsService {
  constructor(
    private readonly billedAmounts: BilledAmountsReader,
    private readonly paymentSums: PaymentSumsReader,
    private readonly laundryActivity: LaundryActivityReader,
    private readonly appliedPromotions: AppliedPromotionReader,
    private readonly customerNames: CustomerNamesReader,
  ) {}

  async customerRanking(
    manager: EntityManager,
    { instants }: ReportRange,
    order: LaundryCustomerRankingOrder,
    page: ReportPage,
    tenantId: string,
  ): Promise<ReportList<CustomerRankingRow>> {
    const orders = await this.laundryActivity.countCreatedByCustomer(
      manager,
      instants,
      tenantId,
    );
    const moved = await this.paymentSums.sumByInvoice(
      manager,
      instants,
      tenantId,
    );
    const customerIdsByInvoice = await this.billedAmounts.customerIdsByInvoice(
      manager,
      moved.map((row) => row.invoiceId),
      tenantId,
    );
    const { rows, totalCount } = orderedPage(
      buildCustomerRanking({ customerIdsByInvoice, moved, orders }),
      compareCustomerRanking(order),
      page,
    );
    // Only for the rows returned (§4.10).
    const names = await this.customerNames.findNames(
      manager,
      rows.map((row) => row.customerId),
      tenantId,
    );
    return {
      rows: rows.map((row) => {
        const customerName = names.get(row.customerId);
        if (customerName === undefined) {
          throw new Error(`Customer ${row.customerId} was not found`);
        }
        return { ...row, customerName };
      }),
      totalCount,
    };
  }

  async promotionUsage(
    manager: EntityManager,
    { instants }: ReportRange,
    page: ReportPage,
    tenantId: string,
  ): Promise<ReportList<PromotionUsageRow>> {
    const invoices = await this.billedAmounts.listDiscounted(
      manager,
      instants,
      tenantId,
    );
    const snapshots = await this.appliedPromotions.findSnapshots(
      manager,
      invoices
        .map((invoice) => invoice.appliedPromotionId)
        .filter((id) => id !== null),
      tenantId,
    );
    return orderedPage(
      buildPromotionUsage(invoices, snapshots),
      comparePromotionUsage,
      page,
    );
  }

  async serviceUsage(
    manager: EntityManager,
    { instants }: ReportRange,
    page: ReportPage,
    tenantId: string,
  ): Promise<ReportList<ServiceUsageRow>> {
    return orderedPage(
      await this.laundryActivity.listLineUsage(manager, instants, tenantId),
      compareServiceUsage,
      page,
    );
  }
}
