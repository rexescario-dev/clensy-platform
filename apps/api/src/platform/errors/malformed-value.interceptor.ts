import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, catchError, throwError } from 'rxjs';
import {
  MALFORMED_VALUE_MESSAGE,
  isMalformedValueError,
} from './malformed-value';

// #272 spec §4: the single, application-wide mapping from a Postgres 22P02
// to the 400 malformed-value error (§4.2 item 4). It is an interceptor, not
// an exception filter, because interceptors run on GraphQL field resolvers
// here (`fieldResolverEnhancers: ['interceptors']` in graphql.module.ts)
// and filters do not; one registration therefore reaches REST handlers,
// root queries and mutations, and nestjs-query relation fields (§4.2 item
// 3, §4.4 "Mechanism").
//
// It only replaces the thrown error: it never retries, swallows or
// continues a request (§4.3 invariant 3), and every other error, including
// every `HttpException` a service already throws, passes through as the
// same instance (§4.3 invariants 1–2).
@Injectable()
export class MalformedValueInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            isMalformedValueError(error)
              ? new BadRequestException(MALFORMED_VALUE_MESSAGE)
              : error,
          ),
        ),
      );
  }
}
