import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MalformedValueInterceptor } from './malformed-value.interceptor';

// #272 spec §4.2 item 4: registers the malformed-value mapping once, for the
// whole application. `AppModule` imports this module; no other module adds
// its own 22P02 handling.
@Module({
  providers: [
    { provide: APP_INTERCEPTOR, useClass: MalformedValueInterceptor },
  ],
})
export class ErrorsModule {}
