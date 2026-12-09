import { ensureJwtRunSecret } from './support/jwt-run-secret';

// Jest globalSetup for the unit suite (#262 spec §4.2). It only ensures the
// run's JWT secret. It must not import ./global-setup.ts or anything that
// provisions a database: unit tests need none.
export default function unitGlobalSetup(): void {
  ensureJwtRunSecret();
}
