import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
// Registers the shared `PromotionDiscountType` enum.
import './promotion.type';

// One application of a promotion to one order (Laundry Promotions spec §4.2,
// §4.9; plan P10): the snapshot fields, the order, the soft pointer to the
// promotion, and when it was applied and removed. Read only through custom
// queries and mutations scoped by the principal's tenant; no nestjs-query
// resolver and no relation fields. `tenantId`, `customerId`, `appliedBy`
// and `removedBy` are not exposed.
@ObjectType('AppliedPromotion')
export class AppliedPromotionType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  laundryOrderId!: string;

  // Soft pointer, no foreign key (§4.2).
  @Field(() => ID, { nullable: true })
  promotionId!: string | null;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  code!: string | null;

  @Field(() => PromotionDiscountType)
  discountType!: PromotionDiscountType;

  @Field(() => Int)
  discountValue!: number;

  @Field(() => Int)
  discountBaseMinorUnits!: number;

  @Field(() => Int)
  discountMinorUnits!: number;

  @Field()
  appliedAt!: Date;

  @Field(() => Date, { nullable: true })
  removedAt!: Date | null;
}
