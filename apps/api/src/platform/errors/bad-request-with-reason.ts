import { BadRequestException } from '@nestjs/common';

// #272 spec §5.2 item 1: a reason-bearing refusal. The body is Nest's usual
// BadRequestException body plus `reason`, and carries all four fields:
// @nestjs/apollo treats an exception as an HTTP exception only when its body
// has `statusCode`, and Nest uses an object body verbatim. REST returns this
// body; GraphQL clients read the reason at `extensions.originalError.reason`.
// Every other field is what the same refusal without a reason produces
// (§5.2 item 2).
export function badRequestWithReason(
  message: string,
  reason: string,
): BadRequestException {
  return new BadRequestException({
    error: 'Bad Request',
    message,
    reason,
    statusCode: 400,
  });
}
