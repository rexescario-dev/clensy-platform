import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

// One customer's loyalty figures (spec §4.4, §4.6). The spend is `Float`
// because it can pass GraphQL's 32-bit `Int`; it is always a whole number of
// minor units, exact up to MAX_SAFE_INTEGER.
@ObjectType('CustomerLoyalty')
export class CustomerLoyaltyType {
  @Field(() => Float)
  lifetimeSpendMinorUnits!: number;

  @Field(() => Int)
  paidTransactionCount!: number;
}
