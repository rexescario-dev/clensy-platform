import { describe, expect, it } from 'vitest';
import { graphQLErrorMessage, graphQLErrorReason, graphQLErrorStatus } from './graphql-error-message';

describe('graphQLErrorMessage', () => {
  it("reads a service exception's message", () => {
    const error = {
      graphQLErrors: [
        {
          extensions: { originalError: { message: 'Cannot weigh a laundry order in status PRICED' } },
          message: 'Cannot weigh a laundry order in status PRICED',
        },
      ],
    };
    expect(graphQLErrorMessage(error)).toBe('Cannot weigh a laundry order in status PRICED');
  });

  it("reads the first constraint of a ValidationPipe failure, not Nest's generic message", () => {
    const error = {
      graphQLErrors: [
        {
          extensions: { originalError: { message: ['weightGrams must not be less than 1'] } },
          message: 'Bad Request Exception',
        },
      ],
    };
    expect(graphQLErrorMessage(error)).toBe('weightGrams must not be less than 1');
  });

  it('falls back to the GraphQL message without an original error', () => {
    expect(graphQLErrorMessage({ graphQLErrors: [{ message: 'Forbidden resource' }] })).toBe('Forbidden resource');
  });

  it.each([
    ['a network error', new Error('Failed to fetch')],
    ['an empty error list', { graphQLErrors: [] }],
    ['an empty message', { graphQLErrors: [{ message: '' }] }],
    ['a null first error', { graphQLErrors: [null] }],
    ['a string first error', { graphQLErrors: ['boom'] }],
    ['an extensions-less, message-less error', { graphQLErrors: [{}] }],
    ['null', null],
    ['a string', 'boom'],
  ])('has no server message for %s', (_label, error) => {
    expect(graphQLErrorMessage(error)).toBeUndefined();
  });
});

// The #272 reason reader, shared by invoice generation and promotions
// (#40 spec §4.10): `extensions.originalError.reason` only, from a thrown
// Apollo error (`graphQLErrors`) or a result (`errors`).
describe('graphQLErrorReason', () => {
  it('reads the first reason from graphQLErrors or errors', () => {
    const error = { extensions: { originalError: { reason: 'PROMOTION_ENDED' } }, message: 'x' };
    expect(graphQLErrorReason({ graphQLErrors: [error] })).toBe('PROMOTION_ENDED');
    expect(graphQLErrorReason({ errors: [error] })).toBe('PROMOTION_ENDED');
    expect(graphQLErrorReason({ errors: [{ message: 'no reason' }], graphQLErrors: [error] })).toBe('PROMOTION_ENDED');
  });

  it.each([
    ['a network error', new Error('Failed to fetch')],
    ['no reason', { graphQLErrors: [{ extensions: { originalError: { message: 'x' } } }] }],
    ['a non-string reason', { graphQLErrors: [{ extensions: { originalError: { reason: 7 } } }] }],
    ['only extensions.code', { graphQLErrors: [{ extensions: { code: 'PROMOTION_ENDED' } }] }],
    ['null', null],
  ])('has no reason for %s', (_label, error) => {
    expect(graphQLErrorReason(error)).toBeUndefined();
  });
});

describe('graphQLErrorStatus', () => {
  it('reads extensions.status, then originalError.statusCode', () => {
    expect(graphQLErrorStatus({ graphQLErrors: [{ extensions: { status: 404 } }] })).toBe(404);
    expect(graphQLErrorStatus({ graphQLErrors: [{ extensions: { originalError: { statusCode: 409 } } }] })).toBe(409);
    expect(graphQLErrorStatus({ errors: [{ extensions: { originalError: { statusCode: 400 } } }] })).toBe(400);
  });

  it('has no status for a network error', () => {
    expect(graphQLErrorStatus(new Error('Failed to fetch'))).toBeUndefined();
  });
});
