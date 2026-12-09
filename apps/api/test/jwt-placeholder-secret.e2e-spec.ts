import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AdminUserEntity } from '../src/modules/admins/infrastructure/persistence/admin-user.entity';
import { SESSION_COOKIE_NAME } from '../src/platform/auth/auth.constants';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import { type SeededOwner, seedOwner } from './helpers/seed-owner';

// #262 spec §4.5 item 4b: a session cookie whose JWT is signed with the old,
// published placeholder secret is rejected by an API built with the run
// secret. The positive control signs the same payload with the run secret,
// so the rejection is shown to come from the key and nothing else.
//
// Characterization test (plan group C3): it passed before the fallback was
// removed, because the Jest global setup already supplied a run secret.
// Its failing run is the break "the API verifies session JWTs with the
// placeholder", made by exporting JWT_SECRET as the placeholder.
//
// Seeding follows admin-foundation.e2e-spec.ts: a random-email owner, no
// lock, left in place.
describe('JWT placeholder secret (e2e)', () => {
  // Assembled from fragments, so no file contains the placeholder literally.
  const placeholder = ['test', 'only', 'placeholder', 'secret'].join('-');
  const CURRENT_ADMIN_QUERY = 'query { currentAdmin { id } }';

  let app: INestApplication<App>;
  let owner: SeededOwner;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Mirrors main.ts's bootstrap(): JwtStrategy reads the session cookie,
    // which needs cookie-parser.
    app.use(cookieParser());
    applyPlatformPipes(app);
    await app.init();

    owner = await seedOwner(
      moduleFixture.get<Repository<AdminUserEntity>>(
        getRepositoryToken(AdminUserEntity),
      ),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  const currentAdminWith = (secret: string) =>
    request(app.getHttpServer())
      .post('/graphql')
      .set(
        'Cookie',
        `${SESSION_COOKIE_NAME}=${new JwtService().sign(
          { sub: owner.id },
          { expiresIn: '5m', secret },
        )}`,
      )
      .send({ query: CURRENT_ADMIN_QUERY });

  it('rejects a session cookie signed with the placeholder', async () => {
    const response = await currentAdminWith(placeholder);

    expect(response.body.data?.currentAdmin).toBeUndefined();
    expect(response.body.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
  });

  it('accepts the same payload signed with the run secret (positive control)', async () => {
    const runSecret = process.env.JWT_SECRET;
    expect(runSecret === undefined || runSecret === '').toBe(false);

    const response = await currentAdminWith(runSecret as string);

    expect(response.body.errors).toBeUndefined();
    expect(response.body.data?.currentAdmin?.id).toBe(owner.id);
  });
});
