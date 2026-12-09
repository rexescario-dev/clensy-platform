import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { NODE_ENV_CASES, withNodeEnv } from '../../../../test/support/node-env';
import { TokenService } from '../infrastructure/token.service';

// Not listed among the brief's explicit "Files (new)" test files, but the
// TDD list under Task 4 explicitly requires two `TokenService` cases (the
// fail-fast-on-missing-secret behavior and the exact-payload-shape
// regression guard) that need a home — this is that home.
const MISSING_SECRET_MESSAGE =
  'JWT_SECRET must be set — platform/auth TokenService refuses to start without it.';

describe('TokenService', () => {
  const buildConfigStub = (overrides: Record<string, unknown>) => ({
    get: (key: string, fallback?: unknown) =>
      key in overrides ? overrides[key] : fallback,
  });

  const buildModule = (
    configStub: Partial<ConfigService>,
  ): Promise<TestingModule> =>
    Test.createTestingModule({
      imports: [JwtModule.register({})],
      providers: [
        TokenService,
        { provide: ConfigService, useValue: configStub },
      ],
    }).compile();

  // #262 spec §4.5 item 1: a missing or empty JWT_SECRET is refused under
  // every NODE_ENV, `test` included, with the existing message.
  describe.each(NODE_ENV_CASES)('with NODE_ENV %s', (_label, nodeEnv) => {
    it.each([
      ['unset', undefined],
      ['empty', ''],
    ])(
      'refuses to start when JWT_SECRET is %s',
      async (_secretLabel, secret) => {
        await withNodeEnv(nodeEnv, async () => {
          const configStub = buildConfigStub({ JWT_SECRET: secret });
          await expect(buildModule(configStub)).rejects.toThrow(
            MISSING_SECRET_MESSAGE,
          );
        });
      },
    );

    it('starts with a non-empty JWT_SECRET', async () => {
      await withNodeEnv(nodeEnv, async () => {
        const configStub = buildConfigStub({
          JWT_SECRET: randomBytes(32).toString('hex'),
        });
        const moduleRef = await buildModule(configStub);
        expect(moduleRef.get(TokenService)).toBeInstanceOf(TokenService);
      });
    });
  });

  it('issues a token whose decoded payload has exactly sub, iat, exp — no role, nothing else', async () => {
    const configStub = buildConfigStub({
      JWT_EXPIRES_IN: '8h',
      JWT_SECRET: 'test-secret',
    });
    const moduleRef = await buildModule(configStub);
    const tokenService = moduleRef.get(TokenService);
    const jwtService = moduleRef.get(JwtService);

    const token = tokenService.issue('admin-1');
    const decoded = jwtService.decode<Record<string, unknown>>(token);

    expect(Object.keys(decoded).sort()).toEqual(['exp', 'iat', 'sub']);
    expect(decoded.sub).toBe('admin-1');
  });
});
