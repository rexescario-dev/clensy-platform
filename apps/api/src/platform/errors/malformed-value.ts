import { QueryFailedError } from 'typeorm';

// #272 spec §4: a malformed value is a client-supplied value that Postgres
// refuses to convert to its column type (SQLSTATE 22P02,
// invalid_text_representation), in practice a non-UUID string for a `uuid`
// column. The API answers it with one fixed 400 message that never echoes
// the value or Postgres's text (§4.2 items 1–2).
export const MALFORMED_VALUE_MESSAGE = 'Invalid ID or value format.';

const POSTGRES_INVALID_TEXT_REPRESENTATION = '22P02';

// Narrow match (§4.3 invariant 1): only a TypeORM `QueryFailedError` whose
// driver error carries 22P02. Unlike `isPostgresUniqueViolation`, there is
// no plain `{ code }` fallback, so no other error shape is ever mapped.
export function isMalformedValueError(
  error: unknown,
): error is QueryFailedError {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driver = error.driverError as { code?: string } | undefined;
  return driver?.code === POSTGRES_INVALID_TEXT_REPRESENTATION;
}
