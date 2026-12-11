'use client';

import type { InvoicePaymentStatus, InvoicePaymentTerms } from '@clensy/client';
import { Button } from '@clensy/ui';
import { useClensyTranslations, type LaundryLogisticsDirection, type LaundryLogisticsStatus } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';

// #42 spec §4.13 "Pay-on-delivery prompt": the order's return-delivery leg is
// COMPLETED, its active invoice has PAY_ON_DELIVERY terms, and money is
// still due. A void invoice is never the active one; it is refused here too.
export function payOnDeliveryDue(
  legs: readonly { direction: LaundryLogisticsDirection; status: LaundryLogisticsStatus }[],
  invoice: { amountDueMinorUnits: number; paymentStatus: InvoicePaymentStatus; paymentTerms: InvoicePaymentTerms } | undefined,
): boolean {
  if (!invoice || invoice.paymentStatus === 'VOID') return false;
  if (invoice.paymentTerms !== 'PAY_ON_DELIVERY' || invoice.amountDueMinorUnits <= 0) return false;
  return legs.some((leg) => leg.direction === 'RETURN_DELIVERY' && leg.status === 'COMPLETED');
}

export interface PayOnDeliveryNoticeProps {
  amountDueMinorUnits: number;
  // The viewer may record a payment on the invoice (`canRecordPayment`).
  canRecordPayment: boolean;
  // Another mutation holds the page lock.
  disabled: boolean;
  // Opens the invoice panel's own Record payment dialog (decision aa).
  onRecordPayment: () => void;
}

// The persistent notice. Its button only opens the existing Record payment
// dialog; nothing is recorded unless staff submit it (D11). A SCHEDULER, who
// can complete a delivery but not record payments, sees no button.
export function PayOnDeliveryNotice({ amountDueMinorUnits, canRecordPayment, disabled, onRecordPayment }: PayOnDeliveryNoticeProps) {
  const t = useClensyTranslations('laundry');
  return (
    <div
      data-pay-on-delivery
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
    >
      <p>{t('logistics.payOnDelivery.due').replace('{amount}', () => formatMinorUnits(amountDueMinorUnits))}</p>
      {canRecordPayment ? (
        <Button type="button" disabled={disabled} onClick={onRecordPayment}>
          {t('logistics.payOnDelivery.recordPayment')}
        </Button>
      ) : null}
    </div>
  );
}
