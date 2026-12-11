import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PayOnDeliveryNotice, payOnDeliveryDue } from '../components/laundry/pay-on-delivery-notice';

// #42 spec §4.13 "Pay-on-delivery prompt": when it shows, and its button.
const RETURN_COMPLETED = { direction: 'RETURN_DELIVERY', status: 'COMPLETED' } as const;
const DUE = { amountDueMinorUnits: 5000, paymentStatus: 'UNPAID', paymentTerms: 'PAY_ON_DELIVERY' } as const;

describe('payOnDeliveryDue', () => {
  it('holds for a completed return leg, a PAY_ON_DELIVERY active invoice and an amount due', () => {
    expect(payOnDeliveryDue([RETURN_COMPLETED], DUE)).toBe(true);
    expect(payOnDeliveryDue([{ direction: 'COLLECTION', status: 'COMPLETED' }, RETURN_COMPLETED], DUE)).toBe(true);
  });

  it.each([
    ['no active invoice', [RETURN_COMPLETED], undefined],
    ['other terms', [RETURN_COMPLETED], { ...DUE, paymentTerms: 'PAY_NOW' }],
    ['nothing due', [RETURN_COMPLETED], { ...DUE, amountDueMinorUnits: 0 }],
    ['an overpaid invoice', [RETURN_COMPLETED], { ...DUE, amountDueMinorUnits: -200 }],
    ['a void invoice', [RETURN_COMPLETED], { ...DUE, paymentStatus: 'VOID' }],
    ['a return leg still en route', [{ direction: 'RETURN_DELIVERY', status: 'EN_ROUTE' }], DUE],
    ['a cancelled return leg', [{ direction: 'RETURN_DELIVERY', status: 'CANCELLED' }], DUE],
    ['only a completed collection', [{ direction: 'COLLECTION', status: 'COMPLETED' }], DUE],
    ['no legs', [], DUE],
  ] as const)('does not hold with %s', (_name, legs, invoice) => {
    expect(payOnDeliveryDue(legs, invoice)).toBe(false);
  });
});

describe('PayOnDeliveryNotice', () => {
  it('says the amount is due and, for a role that may record payments, offers Record payment', () => {
    const html = renderToStaticMarkup(
      <PayOnDeliveryNotice amountDueMinorUnits={5000} canRecordPayment disabled={false} onRecordPayment={vi.fn()} />,
    );
    expect(html).toContain('Payment of ₱50.00 is due on delivery.');
    expect(html).toMatch(/<button[^>]*>Record payment<\/button>/);
  });

  it('has no button for a role that cannot record payments', () => {
    const html = renderToStaticMarkup(
      <PayOnDeliveryNotice amountDueMinorUnits={5000} canRecordPayment={false} disabled={false} onRecordPayment={vi.fn()} />,
    );
    expect(html).toContain('Payment of ₱50.00 is due on delivery.');
    expect(html).not.toContain('<button');
  });
});
