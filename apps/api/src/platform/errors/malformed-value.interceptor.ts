import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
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
//
// Server-side diagnostics (§4.3 invariant 8, revision 6): Nest's exception
// filters do not log an HttpException, so the mapped error would otherwise
// leave no record. Each failed statement gets one warning naming the
// SQLSTATE, the Postgres routine, the request kind, the handler and the SQL
// text (client values are bound parameters). It never includes the error's
// message, its parameters or any other driver field, all of which can carry
// the submitted value. DataLoader rejects every parent of a batched relation
// field with the same error, so `logged` keeps one warning per instance.
@Injectable()
export class MalformedValueInterceptor implements NestInterceptor {
  private readonly logger = new Logger(MalformedValueInterceptor.name);
  private readonly logged = new WeakSet<object>();

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            isMalformedValueError(error)
              ? this.toMalformedValueError(error, context)
              : error,
          ),
        ),
      );
  }

  private toMalformedValueError(
    error: unknown,
    context: ExecutionContext,
  ): BadRequestException {
    if (typeof error === 'object' && error !== null) {
      if (!this.logged.has(error)) {
        this.logged.add(error);
        this.logger.warn(diagnosticOf(error, context));
      }
    }
    return new BadRequestException(MALFORMED_VALUE_MESSAGE);
  }
}

// Reads only the SQLSTATE, the routine and the SQL text.
function diagnosticOf(error: object, context: ExecutionContext): string {
  const { driverError, query } = error as {
    driverError?: { code?: unknown; routine?: unknown };
    query?: unknown;
  };
  const code = text(driverError?.code);
  const routine = text(driverError?.routine);
  const handler = `${context.getClass().name}.${context.getHandler().name}`;
  return (
    `Malformed value: SQLSTATE ${code} (routine ${routine}) in ` +
    `${context.getType()} ${handler}; answered with the 400 ` +
    `malformed-value error. SQL: ${text(query)}`
  );
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : 'unknown';
}
