import { ConflictException } from '@nestjs/common';

// The 409 counterpart of `badRequestWithReason` (#272 spec §5.2 item 1): Nest's
// usual ConflictException body plus `reason`, carrying all four fields so
// @nestjs/apollo treats it as an HTTP exception (it needs `statusCode`) and
// Nest uses the object body verbatim. GraphQL clients read the reason at
// `extensions.originalError.reason`.
export function conflictWithReason(
  message: string,
  reason: string,
): ConflictException {
  return new ConflictException({
    error: 'Conflict',
    message,
    reason,
    statusCode: 409,
  });
}
