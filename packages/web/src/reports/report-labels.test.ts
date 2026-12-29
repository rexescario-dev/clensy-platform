import { describe, expect, it } from 'vitest';
import {
  REPORT_GRANULARITIES,
  REPORT_GRANULARITY_LABEL_KEYS,
  REPORT_INVOICE_PAYMENT_STATUS_LABEL_KEYS,
  REPORT_LOGISTICS_DIRECTION_LABEL_KEYS,
  REPORT_PAYMENT_METHOD_LABEL_KEYS,
  REPORT_PRESET_LABEL_KEYS,
  REPORT_RANGE_ERROR_KEYS,
  REPORT_RANKING_ORDERS,
  REPORT_RANKING_ORDER_LABEL_KEYS,
  REPORT_USAGE_KIND_LABEL_KEYS,
  type ClensyMessages,
} from '../index';
import { getDefaultMessages } from '../i18n/messages';

function message(namespace: keyof ClensyMessages, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], getDefaultMessages()[namespace]);
}

describe('report label keys', () => {
  it.each([
    ['laundry', REPORT_INVOICE_PAYMENT_STATUS_LABEL_KEYS],
    ['laundry', REPORT_LOGISTICS_DIRECTION_LABEL_KEYS],
    ['laundry', REPORT_PAYMENT_METHOD_LABEL_KEYS],
    ['reports', REPORT_GRANULARITY_LABEL_KEYS],
    ['reports', REPORT_PRESET_LABEL_KEYS],
    ['reports', REPORT_RANKING_ORDER_LABEL_KEYS],
    ['reports', REPORT_USAGE_KIND_LABEL_KEYS],
  ] as const)('resolve in the default English %s catalog', (namespace, keys) => {
    for (const key of Object.values(keys)) expect(typeof message(namespace, key), key).toBe('string');
  });

  it('has a reports message for every range refusal', () => {
    expect(REPORT_RANGE_ERROR_KEYS).toHaveLength(4);
    for (const key of REPORT_RANGE_ERROR_KEYS) expect(typeof message('reports', key), key).toBe('string');
  });

  it('covers every value, and every status but VOID', () => {
    expect(Object.keys(REPORT_INVOICE_PAYMENT_STATUS_LABEL_KEYS).sort()).toEqual([
      'OVERPAID',
      'PAID',
      'PARTIALLY_PAID',
      'REFUNDED',
      'UNPAID',
    ]);
    expect(Object.keys(REPORT_PAYMENT_METHOD_LABEL_KEYS).sort()).toEqual([
      'BANK_TRANSFER',
      'CARD',
      'CASH',
      'GCASH',
      'MAYA',
      'OTHER',
    ]);
    expect(Object.keys(REPORT_LOGISTICS_DIRECTION_LABEL_KEYS).sort()).toEqual(['COLLECTION', 'RETURN_DELIVERY']);
    expect(Object.keys(REPORT_USAGE_KIND_LABEL_KEYS).sort()).toEqual(['ADD_ON', 'SERVICE']);
    expect(REPORT_GRANULARITIES).toEqual(['DAY', 'WEEK', 'MONTH']);
    expect(REPORT_RANKING_ORDERS).toEqual(['MONEY_KEPT', 'ORDERS']);
  });
});
