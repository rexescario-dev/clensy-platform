import type {
  InvoiceLineKind,
  InvoicePaymentStatus,
  InvoicePaymentTerms,
  LaundryFulfillmentType as ClientFulfillmentType,
  LaundryIntakeMethod as ClientIntakeMethod,
  LaundryLogisticsAddressInput,
  LaundryLogisticsDirection,
  LaundryLogisticsEventType,
  LaundryLogisticsStatus,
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
      AWAITING_COLLECTION: true,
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

  // #42 plan Task 12: the logistics copy is keyed by the generated enums.
  it('has the logistics copy keyed by the generated enums', () => {
    type Logistics = LaundryMessages['logistics'];
    expectTypeOf<keyof Logistics['direction']>().toEqualTypeOf<LaundryLogisticsDirection>();
    expectTypeOf<keyof Logistics['status']>().toEqualTypeOf<LaundryLogisticsStatus>();
    expectTypeOf<keyof Logistics['event']>().toEqualTypeOf<LaundryLogisticsEventType>();
    expectTypeOf<keyof Logistics['invoiceLine']>().toEqualTypeOf<Exclude<InvoiceLineKind, 'ORDER_LINE'>>();
    expectTypeOf<keyof LaundryMessages['create']['intake']['option']>().toEqualTypeOf<ClientIntakeMethod>();
  });

  // #42 plan Task 13: a required-field message for each required address
  // field of spec §4.3, which are the non-optional fields of the generated
  // address input, and the intake dialog's address and leg error copy.
  it('has the intake address and leg validation copy', () => {
    type Logistics = LaundryMessages['logistics'];
    type RequiredAddressField = {
      [K in keyof LaundryLogisticsAddressInput]-?: undefined extends LaundryLogisticsAddressInput[K] ? never : K;
    }[keyof LaundryLogisticsAddressInput];
    expectTypeOf<keyof Logistics['error']['addressRequired']>().toEqualTypeOf<RequiredAddressField>();
    expectTypeOf<RequiredAddressField>().toEqualTypeOf<'addressLabel' | 'addressLine1' | 'city' | 'postalCode' | 'region'>();
    expectTypeOf<keyof Logistics['error']>().toEqualTypeOf<
      | 'addressRequired'
      | 'addressTooLong'
      | 'feeInvalid'
      | 'feeRequired'
      | 'feeTooLarge'
      | 'load'
      | 'locked'
      | 'propertyRequired'
      | 'reasonRequired'
      | 'reasonTooLong'
      | 'savedUnavailable'
      | 'timeInvalid'
    >();
    expectTypeOf<keyof Logistics['address']>().toEqualTypeOf<
      | 'accessNotes'
      | 'addressLine1'
      | 'addressLine2'
      | 'city'
      | 'copyNote'
      | 'label'
      | 'postalCode'
      | 'region'
      | 'sameAsCollection'
      | 'saved'
      | 'savedEmpty'
      | 'savedError'
      | 'savedLoading'
      | 'savedNeedsCustomer'
      | 'savedOption'
      | 'savedPlaceholder'
      | 'savedTruncated'
      | 'source'
    >();
  });

  // #42 plan Task 14 (Task 12 review item 2): every confirmation is
  // direction-specific; there is no generic Complete or Cancel copy.
  it('has a direction-specific confirmation for every leg', () => {
    type Logistics = LaundryMessages['logistics'];
    expectTypeOf<keyof Logistics['confirm']>().toEqualTypeOf<
      'cancelCollection' | 'cancelReturnDelivery' | 'completeCollection' | 'completeReturnDelivery' | 'fail'
    >();
  });

  // #222 plan Task 8: the invoice voiding copy.
  it('has the invoice voiding copy keys', () => {
    expectTypeOf<keyof LaundryMessages['voiding']>().toEqualTypeOf<
      'action' | 'cancel' | 'disabledHint' | 'error' | 'history' | 'moreHistory' | 'permanent' | 'reason' | 'reasonCount' | 'reasonRequired' | 'reasonTooLong' | 'relatedError' | 'replacedBy' | 'replaces' | 'replacesUnknown' | 'submit' | 'submitting' | 'success' | 'title' | 'voidedAt' | 'voidedBy' | 'voidReason'
    >();
    expectTypeOf<keyof LaundryMessages['voiding']['error']>().toEqualTypeOf<'locked' | 'voidInvoice'>();
  });
});
