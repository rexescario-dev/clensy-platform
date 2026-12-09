import { randomBytes } from 'node:crypto';

// #262 spec §4.2: the API has no fallback JWT secret, so every Jest run
// needs one. When JWT_SECRET is unset or empty, this sets a random value
// from the CSPRNG; an explicitly supplied value is kept. It is called only
// from the unit and e2e Jest `globalSetup`, which runs once per invocation
// in the parent process, so every worker inherits the same value. It never
// prints, logs or writes the value.
export function ensureJwtRunSecret(env: NodeJS.ProcessEnv = process.env): void {
  if (env.JWT_SECRET === undefined || env.JWT_SECRET === '') {
    env.JWT_SECRET = randomBytes(32).toString('base64url');
  }
}
