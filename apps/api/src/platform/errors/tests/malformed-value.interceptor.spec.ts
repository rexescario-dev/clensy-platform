import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { QueryFailedError } from 'typeorm';
import { AppModule } from '../../../app/app.module';
import { ErrorsModule } from '../errors.module';
import { MalformedValueInterceptor } from '../malformed-value.interceptor';

// #272 spec §4 and §7.1 items 1 and 5: the one global mapping from Postgres
// SQLSTATE 22P02 to the fixed 400 malformed-value error, and nothing else,
// with one value-free server-side warning per failed statement (§4.3
// invariant 8).

const BAD = 'not-a-uuid';
const SQL = 'SELECT "c"."id" FROM "customer_entity" "c" WHERE "c"."id" = $1';

class CustomerResolver {}

function customers(): void {}

function failingHandler(error: unknown): CallHandler {
  return { handle: () => throwError(() => error) };
}

// The shape a real driver error has: the message, `where` and the bound
// parameter all carry the submitted value; `routine` does not.
function queryFailed(code: string): QueryFailedError {
  return new QueryFailedError(
    SQL,
    [BAD],
    Object.assign(new Error(`invalid input syntax for type uuid: "${BAD}"`), {
      code,
      routine: 'string_to_uuid',
      where: `unnamed portal parameter $1 = '${BAD}'`,
    }),
  );
}

describe('MalformedValueInterceptor', () => {
  const context = {
    getClass: () => CustomerResolver,
    getHandler: () => customers,
    getType: () => 'graphql',
  } as unknown as ExecutionContext;
  let interceptor: MalformedValueInterceptor;
  let warn: jest.SpyInstance;

  function warnings(): string[] {
    return warn.mock.calls.map(([message]) => String(message));
  }

  beforeEach(() => {
    interceptor = new MalformedValueInterceptor();
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => warn.mockRestore());

  it('turns a 22P02 QueryFailedError into the fixed malformed-value BadRequestException', async () => {
    const result = lastValueFrom(
      interceptor.intercept(context, failingHandler(queryFailed('22P02'))),
    );

    await expect(result).rejects.toBeInstanceOf(BadRequestException);
    const thrown = (await result.catch(
      (error: unknown) => error,
    )) as BadRequestException;
    expect(thrown.getResponse()).toEqual({
      error: 'Bad Request',
      message: 'Invalid ID or value format.',
      statusCode: 400,
    });
  });

  it('writes one value-free warning naming the SQLSTATE, routine, request kind, handler and SQL', async () => {
    await lastValueFrom(
      interceptor.intercept(context, failingHandler(queryFailed('22P02'))),
    ).catch(() => undefined);

    expect(warnings()).toHaveLength(1);
    const [logged] = warnings();
    expect(logged).toContain('22P02');
    expect(logged).toContain('string_to_uuid');
    expect(logged).toContain('graphql');
    expect(logged).toContain('CustomerResolver.customers');
    expect(logged).toContain(SQL);
    expect(logged).not.toContain(BAD);
    expect(logged).not.toContain('invalid input syntax');
  });

  it('warns once for one error instance mapped by several field resolvers', async () => {
    const error = queryFailed('22P02');

    const first = lastValueFrom(
      interceptor.intercept(context, failingHandler(error)),
    );
    const second = lastValueFrom(
      interceptor.intercept(context, failingHandler(error)),
    );

    await expect(first).rejects.toBeInstanceOf(BadRequestException);
    await expect(second).rejects.toBeInstanceOf(BadRequestException);
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).not.toContain(BAD);
  });

  it.each([
    ['a 23505 QueryFailedError', queryFailed('23505')],
    ['a 22003 QueryFailedError', queryFailed('22003')],
    [
      'a plain Error with code 22P02',
      Object.assign(new Error('pg'), { code: '22P02' }),
    ],
    ['a plain Error', new Error('x')],
    ['a NotFoundException', new NotFoundException('missing')],
  ])(
    'passes %s through as the same instance, writing no warning',
    async (_label, error) => {
      await expect(
        lastValueFrom(interceptor.intercept(context, failingHandler(error))),
      ).rejects.toBe(error);
      expect(warnings()).toEqual([]);
    },
  );

  it('emits a successful handler value unchanged', async () => {
    const value = { id: 'x' };

    await expect(
      lastValueFrom(
        interceptor.intercept(context, { handle: () => of(value) }),
      ),
    ).resolves.toBe(value);
  });

  it('is registered once, globally, as APP_INTERCEPTOR through ErrorsModule in AppModule', () => {
    expect(Reflect.getMetadata('providers', ErrorsModule)).toContainEqual({
      provide: APP_INTERCEPTOR,
      useClass: MalformedValueInterceptor,
    });
    expect(Reflect.getMetadata('imports', AppModule)).toContain(ErrorsModule);
  });
});
