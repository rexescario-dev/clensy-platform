import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  NotFoundException,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { QueryFailedError } from 'typeorm';
import { AppModule } from '../../../app/app.module';
import { ErrorsModule } from '../errors.module';
import { MalformedValueInterceptor } from '../malformed-value.interceptor';

// #272 spec §4 and §7.1 item 1: the one global mapping from Postgres
// SQLSTATE 22P02 to the fixed 400 malformed-value error, and nothing else.

function failingHandler(error: unknown): CallHandler {
  return { handle: () => throwError(() => error) };
}

function queryFailed(code: string): QueryFailedError {
  return new QueryFailedError(
    'select 1',
    [],
    Object.assign(new Error('pg'), { code }),
  );
}

describe('MalformedValueInterceptor', () => {
  const interceptor = new MalformedValueInterceptor();
  const context = {} as ExecutionContext;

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

  it.each([
    ['a 23505 QueryFailedError', queryFailed('23505')],
    ['a 22003 QueryFailedError', queryFailed('22003')],
    [
      'a plain Error with code 22P02',
      Object.assign(new Error('pg'), { code: '22P02' }),
    ],
    ['a plain Error', new Error('x')],
    ['a NotFoundException', new NotFoundException('missing')],
  ])('passes %s through as the same instance', async (_label, error) => {
    await expect(
      lastValueFrom(interceptor.intercept(context, failingHandler(error))),
    ).rejects.toBe(error);
  });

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
