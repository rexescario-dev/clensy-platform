import { randomBytes } from 'node:crypto';
import { ensureJwtRunSecret } from '../../../../test/support/jwt-run-secret';

// #262 spec §4.5 item 5: the Jest global setup gives every run one
// generated JWT_SECRET unless one is supplied. Every case works on a fresh
// plain object, never on the real `process.env`, and no value is printed
// or snapshotted (invariant 6).
describe('ensureJwtRunSecret', () => {
  const BASE64URL_32_BYTES = /^[A-Za-z0-9_-]{43}$/;

  it('generates a secret when JWT_SECRET is absent', () => {
    const env: NodeJS.ProcessEnv = {};
    ensureJwtRunSecret(env);
    expect(env.JWT_SECRET).toMatch(BASE64URL_32_BYTES);
  });

  it('generates a secret when JWT_SECRET is empty', () => {
    const env: NodeJS.ProcessEnv = { JWT_SECRET: '' };
    ensureJwtRunSecret(env);
    expect(env.JWT_SECRET).toMatch(BASE64URL_32_BYTES);
  });

  it('keeps an explicitly supplied JWT_SECRET unchanged', () => {
    const supplied = randomBytes(24).toString('hex');
    const env: NodeJS.ProcessEnv = { JWT_SECRET: supplied };
    ensureJwtRunSecret(env);
    expect(env.JWT_SECRET === supplied).toBe(true);
  });

  it('generates a different secret on each call', () => {
    const first: NodeJS.ProcessEnv = {};
    const second: NodeJS.ProcessEnv = {};
    ensureJwtRunSecret(first);
    ensureJwtRunSecret(second);
    expect(first.JWT_SECRET === second.JWT_SECRET).toBe(false);
  });

  it('adds or changes no other key', () => {
    const env: NodeJS.ProcessEnv = { NODE_ENV: 'test', OTHER: 'value' };
    ensureJwtRunSecret(env);
    expect(Object.keys(env).sort()).toEqual([
      'JWT_SECRET',
      'NODE_ENV',
      'OTHER',
    ]);
    expect(env.NODE_ENV).toBe('test');
    expect(env.OTHER).toBe('value');
  });
});
