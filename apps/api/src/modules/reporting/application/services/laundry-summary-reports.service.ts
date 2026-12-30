import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BilledAmountsReader } from '../../../billing/application/services/billed-amounts-reader';
import { InvoicePaymentStatus } from '../../../billing/domain/invoice-payment-status';
import { LaundryActivityReader } from '../../../laundry/application/services/laundry-activity-reader';
import { LogisticsEventCountsReader } from '../../../logistics/application/services/logistics-event-counts-reader';
import { LaundryLogisticsDirection } from '../../../logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../../logistics/domain/laundry-logistics-event-type';
import { PaymentSumsReader } from '../../../payments/application/services/payment-sums-reader';
import { PaymentMethod } from '../../../payments/domain/payment-method';
import { paidInvoiceCustomerId } from '../../domain/customer-ranking';
import { sumExact } from '../../domain/exact-sum';
import {
  type PaymentFigures,
  sumPaymentFigures,
} from '../../domain/payment-figures';
import {
  type PeriodSummary,
  summarizePeriods,
} from '../../domain/period-summary';
import type { LaundryReportGranularity } from '../../domain/report-buckets';
import type { ReportRange } from '../../domain/report-range';

export interface CustomerActivity {
  createdOrderCount: number;
  // Customers with at least one received payment. A refund is not one.
  customersWhoPaidCount: number;
  customersWithOrdersCount: number;
}

export interface DeliveryDirectionFigures {
  cancelledCount: number;
  completedCount: number;
  direction: LaundryLogisticsDirection;
  failedCount: number;
  feesBilledMinorUnits: number;
  requestedCount: number;
}

export interface DeliveryReport {
  // Both directions, collection first.
  directions: DeliveryDirectionFigures[];
}

export interface PaymentMethodFigures extends PaymentFigures {
  method: PaymentMethod;
}

export interface PaymentReport {
  // Every method, used or not.
  methods: PaymentMethodFigures[];
  totals: PaymentFigures;
}

export interface ReceivablesReport {
  // Outstanding and credit are never netted.
  creditMinorUnits: number;
  outstandingMinorUnits: number;
  // Every status but VOID, used or not.
  statuses: ReceivablesStatusFigures[];
}

export interface ReceivablesStatusFigures {
  amountPaidMinorUnits: number;
  invoiceCount: number;
  netMinorUnits: number;
  paymentStatus: InvoicePaymentStatus;
}

// The five laundry reports that are not paged lists (Laundry reporting spec
// §4.3–§4.5, §4.8, §4.9). The owning modules calculate; this combines their
// figures and adds the zeros they leave out. `manager` comes from
// `ReportSnapshot.runAll`, and its one connection runs one query at a time,
// so the readers are awaited in turn.
@Injectable()
export class LaundrySummaryReportsService {
  constructor(
    private readonly billedAmounts: BilledAmountsReader,
    private readonly paymentSums: PaymentSumsReader,
    private readonly laundryActivity: LaundryActivityReader,
    private readonly logisticsEventCounts: LogisticsEventCountsReader,
  ) {}

  async customerActivity(
    manager: EntityManager,
    { instants }: ReportRange,
    tenantId: string,
  ): Promise<CustomerActivity> {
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
    const paidInvoiceIds = moved
      .filter((row) => row.receivedMinorUnits > 0)
      .map((row) => row.invoiceId);
    const customerIdsByInvoice = await this.billedAmounts.customerIdsByInvoice(
      manager,
      paidInvoiceIds,
      tenantId,
    );
    return {
      createdOrderCount: sumExact(orders, 'orderCount'),
      customersWhoPaidCount: new Set(
        paidInvoiceIds.map((id) =>
          paidInvoiceCustomerId(customerIdsByInvoice, id),
        ),
      ).size,
      customersWithOrdersCount: orders.length,
    };
  }

  async deliveryReport(
    manager: EntityManager,
    { instants }: ReportRange,
    tenantId: string,
  ): Promise<DeliveryReport> {
    const events = await this.logisticsEventCounts.countByDirection(
      manager,
      instants,
      tenantId,
    );
    const fees = await this.billedAmounts.sumFeesByKind(
      manager,
      instants,
      tenantId,
    );
    const figures = (
      direction: LaundryLogisticsDirection,
      feesBilledMinorUnits: number,
    ): DeliveryDirectionFigures => {
      const count = (type: LaundryLogisticsEventType): number =>
        events.find((row) => row.direction === direction && row.type === type)
          ?.count ?? 0;
      return {
        cancelledCount: count(LaundryLogisticsEventType.CANCELLED),
        completedCount: count(LaundryLogisticsEventType.COMPLETED),
        direction,
        failedCount: count(LaundryLogisticsEventType.FAILED),
        feesBilledMinorUnits,
        requestedCount: count(LaundryLogisticsEventType.CREATED),
      };
    };
    return {
      directions: [
        figures(
          LaundryLogisticsDirection.COLLECTION,
          fees.collectionFeeMinorUnits,
        ),
        figures(
          LaundryLogisticsDirection.RETURN_DELIVERY,
          fees.returnDeliveryFeeMinorUnits,
        ),
      ],
    };
  }

  async paymentReport(
    manager: EntityManager,
    { instants }: ReportRange,
    tenantId: string,
  ): Promise<PaymentReport> {
    const sums = await this.paymentSums.sumByMethod(
      manager,
      instants,
      tenantId,
    );
    return {
      methods: Object.values(PaymentMethod).map((method) => ({
        ...sumPaymentFigures(sums.filter((row) => row.method === method)),
        method,
      })),
      totals: sumPaymentFigures(sums),
    };
  }

  async periodSummary(
    manager: EntityManager,
    range: ReportRange,
    granularity: LaundryReportGranularity,
    tenantId: string,
  ): Promise<PeriodSummary> {
    const { instants } = range;
    return summarizePeriods(range, granularity, {
      billed: await this.billedAmounts.listByDate(manager, instants, tenantId),
      moved: await this.paymentSums.sumByDate(manager, instants, tenantId),
      priced: await this.laundryActivity.listPricedByDate(
        manager,
        instants,
        tenantId,
      ),
    });
  }

  // How the invoices billed in the range stand now. The amount due and the
  // receivable rule are billing's (spec §4.5 rule 1).
  async receivablesReport(
    manager: EntityManager,
    { instants }: ReportRange,
    tenantId: string,
  ): Promise<ReceivablesReport> {
    const { creditMinorUnits, outstandingMinorUnits, statuses } =
      await this.billedAmounts.readStanding(manager, instants, tenantId);
    return {
      creditMinorUnits,
      outstandingMinorUnits,
      statuses: Object.values(InvoicePaymentStatus)
        .filter((status) => status !== InvoicePaymentStatus.VOID)
        .map(
          (paymentStatus) =>
            statuses.find((row) => row.paymentStatus === paymentStatus) ?? {
              amountPaidMinorUnits: 0,
              invoiceCount: 0,
              netMinorUnits: 0,
              paymentStatus,
            },
        ),
    };
  }
}
