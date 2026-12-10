import { Field, ID, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

// Input for `voidInvoice` (Invoice Voiding spec §4.7). No length decorator
// on `reason`: the trimmed-length rules (A1, A2) run in the service, so the
// messages and the code-point count are the service's (#39 decision c).
// `@IsString()` on the id, the `GenerateInvoiceFromOrderInput` convention.
@InputType()
export class VoidInvoiceInput {
  @Field(() => ID)
  @IsString()
  invoiceId!: string;

  @Field()
  @IsString()
  reason!: string;
}
