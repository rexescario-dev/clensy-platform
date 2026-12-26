import { promotionRefusalMessageKey } from '@clensy/web';
import { graphQLErrorReason, graphQLErrorStatus } from './graphql-error-message';

const NOT_FOUND = 404;

// The `promotions` message key for a failed promotion mutation (#40 spec
// §4.10, §4.12). A refusal is recognised by its reason, never by its
// message or `extensions.code`; a 404 (an order or a selected promotion
// that is missing or another tenant's) by its status. Anything else,
// including a reason the web does not know, is the generic message.
export function promotionFailureKey(error: unknown): string {
  const reason = graphQLErrorReason(error);
  if (reason !== undefined) return promotionRefusalMessageKey(reason);
  return graphQLErrorStatus(error) === NOT_FOUND ? 'failure.notFound' : promotionRefusalMessageKey(undefined);
}
