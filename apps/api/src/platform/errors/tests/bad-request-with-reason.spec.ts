import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication } from '@nestjs/common';
import { GraphQLModule, Query, Resolver } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { badRequestWithReason } from '../bad-request-with-reason';

// #272 spec §5.2 item 1: a reason-bearing refusal's body is Nest's usual
// body plus `reason`, with all four fields, so REST returns it and
// @nestjs/apollo still treats it as an HTTP exception (it needs
// `statusCode`) and copies it to `extensions.originalError`.

@Resolver()
class ReasonTestResolver {
  @Query(() => String)
  refused(): string {
    throw badRequestWithReason('m', 'R');
  }
}

describe('badRequestWithReason', () => {
  it('builds a 400 whose body is exactly error, message, reason and statusCode', () => {
    const exception = badRequestWithReason('m', 'R');

    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toEqual({
      error: 'Bad Request',
      message: 'm',
      reason: 'R',
      statusCode: 400,
    });
    expect(exception.message).toBe('m');
  });

  describe('through Apollo', () => {
    let app: INestApplication;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          GraphQLModule.forRoot<ApolloDriverConfig>({
            autoSchemaFile: true,
            driver: ApolloDriver,
          }),
        ],
        providers: [ReasonTestResolver],
      }).compile();
      app = moduleRef.createNestApplication();
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    it('surfaces BAD_REQUEST with the reason at extensions.originalError.reason', async () => {
      const response = await request(app.getHttpServer() as Server)
        .post('/graphql')
        .send({ query: '{ refused }' });

      const body = response.body as {
        errors?: {
          extensions?: {
            code?: string;
            originalError?: { reason?: string };
          };
        }[];
      };
      expect(body.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
      expect(body.errors?.[0]?.extensions?.originalError?.reason).toBe('R');
    });
  });
});
