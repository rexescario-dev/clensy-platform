import { Field, Float, ObjectType } from '@nestjs/graphql';

// One customer's balance (Customer History & Loyalty spec §4.3, §4.6).
// `Float`, not `Int`: a customer's sums can pass GraphQL's 32-bit `Int`, and
// a JSON number is exact for every integer up to MAX_SAFE_INTEGER, which the
// calculation enforces. The values are always whole minor units.
@ObjectType('CustomerBalance')
export class CustomerBalanceType {
  @Field(() => Float)
  creditMinorUnits!: number;

  @Field(() => Float)
  outstandingMinorUnits!: number;
}
