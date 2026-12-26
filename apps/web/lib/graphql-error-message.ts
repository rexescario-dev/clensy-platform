interface ServerGraphQLError {
  extensions?: { originalError?: { message?: unknown } };
  message?: unknown;
}

interface ErrorCarrier {
  errors?: readonly unknown[];
  graphQLErrors?: readonly unknown[];
}

// The server's own message on a failed Apollo mutation, for an inline
// alert (#155 §Submit: "the server message when Apollo exposes one").
// Nest puts a service exception's text, or a ValidationPipe failure's
// constraint list, in `extensions.originalError.message`; the top-level
// message of a pipe failure is only "Bad Request Exception". A network
// failure, or any other shape, has none: the caller shows its own copy.
export function graphQLErrorMessage(error: unknown): string | undefined {
  const errors = (error as { graphQLErrors?: unknown } | null | undefined)?.graphQLErrors;
  if (!Array.isArray(errors) || errors.length === 0) return undefined;
  const candidate: unknown = errors[0];
  if (typeof candidate !== 'object' || candidate === null) return undefined;
  const first = candidate as ServerGraphQLError;
  const original = first.extensions?.originalError?.message;
  if (typeof original === 'string' && original !== '') return original;
  if (Array.isArray(original) && typeof original[0] === 'string' && original[0] !== '') return original[0];
  return typeof first.message === 'string' && first.message !== '' ? first.message : undefined;
}

// The first refusal reason at `extensions.originalError.reason` (#272 spec
// §5.2 item 5, §5.3 invariant 2), from a thrown Apollo error
// (`graphQLErrors`) or a mutation result (`errors`). Never the message,
// never `extensions.code`: a 409 arrives as INTERNAL_SERVER_ERROR.
export function graphQLErrorReason(source: unknown): string | undefined {
  return graphQLErrorReasons(source)[0];
}

// Every refusal reason the source carries, in order.
export function graphQLErrorReasons(source: unknown): string[] {
  return carriedErrors(source)
    .map((error) => originalErrorOf(error)?.reason)
    .filter((reason): reason is string => typeof reason === 'string' && reason !== '');
}

// The HTTP status Nest attached: `extensions.status` (404, 409), else
// `extensions.originalError.statusCode` (every status). The
// `staffMutationErrorKey` two-shape read.
export function graphQLErrorStatus(source: unknown): number | undefined {
  for (const error of carriedErrors(source)) {
    const extensions = extensionsOf(error);
    const status = extensions?.status ?? originalErrorOf(error)?.statusCode;
    if (typeof status === 'number') return status;
  }
  return undefined;
}

function carriedErrors(source: unknown): unknown[] {
  if (typeof source !== 'object' || source === null) return [];
  const { errors, graphQLErrors } = source as ErrorCarrier;
  return [...(Array.isArray(errors) ? errors : []), ...(Array.isArray(graphQLErrors) ? graphQLErrors : [])];
}

function extensionsOf(error: unknown): Record<string, unknown> | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const { extensions } = error as { extensions?: unknown };
  return typeof extensions === 'object' && extensions !== null ? (extensions as Record<string, unknown>) : undefined;
}

function originalErrorOf(error: unknown): Record<string, unknown> | undefined {
  const originalError = extensionsOf(error)?.originalError;
  return typeof originalError === 'object' && originalError !== null
    ? (originalError as Record<string, unknown>)
    : undefined;
}
