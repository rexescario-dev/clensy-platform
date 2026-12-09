import { Module, type Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ADMIN_IDENTITY_LOOKUP } from '../../src/platform/auth/application/admin-identity-lookup.port';
import { JwtStrategy } from '../../src/platform/auth/infrastructure/jwt.strategy';
import { TokenService } from '../../src/platform/auth/infrastructure/token.service';

// Child-process entrypoint for jwt-secret-startup.e2e-spec.ts (#262 spec
// §4.5 item 2, children b and c). It starts a minimal Nest context with the
// real ConfigModule and ONE of the two classes that read JWT_SECRET, so each
// class's own startup failure is observable on its own. It uses no database:
// JwtStrategy's identity lookup is a stub. Exit 0 means the class started.

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), JwtModule.register({})],
  providers: [TokenService],
})
class TokenServiceProbeModule {}

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  providers: [
    JwtStrategy,
    {
      provide: ADMIN_IDENTITY_LOOKUP,
      useValue: { findActiveAdminById: () => Promise.resolve(null) },
    },
  ],
})
class JwtStrategyProbeModule {}

const PROBES: Record<string, Type> = {
  'jwt-strategy': JwtStrategyProbeModule,
  'token-service': TokenServiceProbeModule,
};

async function main(): Promise<void> {
  const probe = PROBES[process.argv[2] ?? ''];
  if (probe === undefined) {
    throw new Error('usage: jwt-secret-probe <token-service|jwt-strategy>');
  }
  const context = await NestFactory.createApplicationContext(probe, {
    abortOnError: false,
  });
  await context.close();
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  },
);
