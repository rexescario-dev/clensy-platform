import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication } from '@nestjs/common';
import { GraphQLModule, Query, Resolver } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { conflictWithReason } from '../conflict-with-reason';

// The 409 counterpart of `badRequestWithReason` (#272 spec §5.2 item 1): the
// body is Nest's usual ConflictException body plus `reason`, with all four
// fields, so REST returns it and @nestjs/apollo still treats it as an HTTP
// exception (it needs `statusCode`) and copies it to
// `extensions.originalError`.

@Resolver()
class ReasonTestResolver {
  @Query(() => String)
  refused(): string {
    throw conflictWithReason('m', 'R');
  }
}

describe('conflictWithReason', () => {
  it('builds a 409 whose body is exactly error, message, reason and statusCode', () => {
    const exception = conflictWithReason('m', 'R');

    expect(exception.getStatus()).toBe(409);
    expect(exception.getResponse()).toEqual({
      error: 'Conflict',
      message: 'm',
      reason: 'R',
      statusCode: 409,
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

    it('surfaces status 409 with the reason at extensions.originalError.reason', async () => {
      const response = await request(app.getHttpServer() as Server)
        .post('/graphql')
        .send({ query: '{ refused }' });

      const body = response.body as {
        errors?: {
          extensions?: {
            originalError?: { reason?: string };
            status?: number;
          };
        }[];
      };
      expect(body.errors?.[0]?.extensions?.status).toBe(409);
      expect(body.errors?.[0]?.extensions?.originalError?.reason).toBe('R');
    });
  });
});
