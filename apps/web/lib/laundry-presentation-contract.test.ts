import type {
  InvoicePaymentStatus,
  InvoicePaymentTerms,
  LaundryFulfillmentType as ClientFulfillmentType,
  LaundryOrderStatus as ClientStatus,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentType,
  Role,
} from '@clensy/client';
import {
  LAUNDRY_ORDER_STATUSES,
  type AdminRole,
  type ClensyMessages,
  type LaundryFulfillmentType,
  type LaundryOrderStatus,
} from '@clensy/web';
import { describe, expect, expectTypeOf, it } from 'vitest';

type LaundryMessages = ClensyMessages['laundry'];

describe('laundry presentation contract with the generated client', () => {
  it('uses exactly the generated status, fulfillment and role unions', () => {
    expectTypeOf<LaundryOrderStatus>().toEqualTypeOf<ClientStatus>();
    expectTypeOf<LaundryFulfillmentType>().toEqualTypeOf<ClientFulfillmentType>();
    expectTypeOf<AdminRole>().toEqualTypeOf<Role>();
  });

  it('lists every generated status once and labels every status, fulfillment and invoice enum value', () => {
    const everyStatus: Record<ClientStatus, true> = {
      AWAITING_DELIVERY: true,
      AWAITING_PAYMENT: true,
      AWAITING_PICKUP: true,
      CANCELLED: true,
      COMPLETED: true,
      DAMAGED: true,
      LOST: true,
      PAID: true,
      PRICED: true,
      PROCESSING: true,
      READY: true,
      RECEIVED: true,
      REFUNDED: true,
      REJECTED: true,
      WEIGHED: true,
    };
    expect([...LAUNDRY_ORDER_STATUSES].sort()).toEqual(Object.keys(everyStatus).sort());
    expectTypeOf<keyof LaundryMessages['invoicePaymentStatus']>().toEqualTypeOf<InvoicePaymentStatus>();
    expectTypeOf<keyof LaundryMessages['payments']['status']>().toEqualTypeOf<PaymentRecordStatus>();
    expectTypeOf<keyof LaundryMessages['payments']['method']>().toEqualTypeOf<PaymentMethod>();
    expectTypeOf<keyof LaundryMessages['payments']['type']>().toEqualTypeOf<PaymentType>();
    expectTypeOf<keyof LaundryMessages['paymentTerms']>().toEqualTypeOf<InvoicePaymentTerms>();
    expectTypeOf<keyof LaundryMessages['status']>().toEqualTypeOf<ClientStatus>();
    expectTypeOf<keyof LaundryMessages['fulfillment']>().toEqualTypeOf<ClientFulfillmentType>();
  });

  // #222 plan Task 8: the invoice voiding copy.
  it('has the invoice voiding copy keys', () => {
    expectTypeOf<keyof LaundryMessages['voiding']>().toEqualTypeOf<
      'action' | 'cancel' | 'disabledHint' | 'error' | 'history' | 'moreHistory' | 'permanent' | 'reason' | 'reasonCount' | 'reasonRequired' | 'reasonTooLong' | 'relatedError' | 'replacedBy' | 'replaces' | 'replacesUnknown' | 'submit' | 'submitting' | 'success' | 'title' | 'voidedAt' | 'voidedBy' | 'voidReason'
    >();
    expectTypeOf<keyof LaundryMessages['voiding']['error']>().toEqualTypeOf<'locked' | 'voidInvoice'>();
  });
});
