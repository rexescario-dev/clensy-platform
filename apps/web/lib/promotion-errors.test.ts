import { describe, expect, it } from 'vitest';
import { promotionFailureKey } from './promotion-errors';

function refusal(reason: unknown, status = 400) {
  return {
    graphQLErrors: [
      {
        extensions: { code: 'BAD_REQUEST', originalError: { message: 'any text', reason, statusCode: status } },
        message: 'any text',
      },
    ],
  };
}

// #40 spec §4.10, §4.12: refusals by reason at
// `extensions.originalError.reason`, never by message or `extensions.code`.
describe('promotionFailureKey', () => {
  it('maps a refusal reason to its message', () => {
    expect(promotionFailureKey(refusal('PROMOTION_CODE_UNKNOWN'))).toBe('refusal.promotionCodeUnknown');
    expect(promotionFailureKey(refusal('ORDER_HAS_ACTIVE_INVOICE'))).toBe('refusal.orderHasActiveInvoice');
  });

  // 409s arrive as INTERNAL_SERVER_ERROR with the reason still at
  // originalError.reason (existing platform behaviour).
  it('reads the 409 code-taken reason despite the INTERNAL_SERVER_ERROR code', () => {
    const conflict = {
      graphQLErrors: [
        {
          extensions: {
            code: 'INTERNAL_SERVER_ERROR',
            originalError: { reason: 'PROMOTION_CODE_TAKEN', statusCode: 409 },
            status: 409,
          },
          message: 'This promotion code is already in use',
        },
      ],
    };
    expect(promotionFailureKey(conflict)).toBe('refusal.promotionCodeTaken');
  });

  it('reads a reason from a result with errors', () => {
    expect(promotionFailureKey({ errors: refusal('PROMOTION_ENDED').graphQLErrors })).toBe('refusal.promotionEnded');
  });

  it('shows not found for a 404, by status in either place', () => {
    expect(
      promotionFailureKey({ graphQLErrors: [{ extensions: { code: 'INTERNAL_SERVER_ERROR', status: 404 }, message: 'x' }] }),
    ).toBe('failure.notFound');
    expect(
      promotionFailureKey({ graphQLErrors: [{ extensions: { originalError: { statusCode: 404 } }, message: 'x' }] }),
    ).toBe('failure.notFound');
  });

  it('shows the generic message for an unknown reason, a message-only error or a network failure', () => {
    expect(promotionFailureKey(refusal('SOMETHING_NEW'))).toBe('refusal.generic');
    expect(promotionFailureKey({ graphQLErrors: [{ message: 'This promotion has ended' }] })).toBe('refusal.generic');
    expect(promotionFailureKey(new Error('Failed to fetch'))).toBe('refusal.generic');
    expect(promotionFailureKey(undefined)).toBe('refusal.generic');
  });
});
