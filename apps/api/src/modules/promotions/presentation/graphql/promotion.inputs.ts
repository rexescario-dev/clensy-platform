import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import {
  MAX_INT32,
  PROMOTION_APPLY_CODE_MAX_LENGTH,
  PROMOTION_CODE_MAX_LENGTH,
  PROMOTION_CODE_MIN_LENGTH,
  PROMOTION_NAME_MAX_LENGTH,
} from '../../domain/promotion-fields';

// Laundry Promotions spec §4.1, §4.3, §4.5, §4.9; plan P10.
//
// Ids are `@IsString()` (not `@IsUUID()`), the `CreateBookingInput` /
// `LaundryOrderRefInput` convention: existence is the service's check, and
// a malformed id is the #272 malformed-value 400, mapped once by
// `MalformedValueInterceptor` (A3).
//
// class-validator carries the §4.1 field limits (the global ValidationPipe
// answers with the existing validation 400); the domain
// (`validatePromotionFields`) re-runs every rule on the merged row, with the
// per-type `discountValue` maximum and `endsAt > startsAt`. Strings are
// trimmed first, so a padded value that fits after trimming is accepted.

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

// Not omitted: an explicit null is validated, and so refused. A required
// field of `updatePromotion` may be omitted (it keeps its value) but never
// null.
const isProvided = (_object: object, value: unknown): boolean =>
  value !== undefined;

@InputType()
export class CreatePromotionInput {
  @Field()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(PROMOTION_NAME_MAX_LENGTH)
  name!: string;

  // Optional. Stored upper-case; unique within the tenant ignoring case.
  @Field(() => String, { nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(PROMOTION_CODE_MIN_LENGTH)
  @MaxLength(PROMOTION_CODE_MAX_LENGTH)
  @Matches(CODE_PATTERN)
  code?: string | null;

  @Field(() => PromotionDiscountType)
  @IsEnum(PromotionDiscountType)
  discountType!: PromotionDiscountType;

  // Basis points 1–10,000 for PERCENTAGE (checked by the domain), minor
  // units 1–2,147,483,647 for FIXED_AMOUNT.
  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  discountValue!: number;

  @Field()
  @IsDate()
  startsAt!: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  @IsDate()
  endsAt?: Date | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  minOrderAmountMinorUnits?: number | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  minWeightGrams?: number | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  serviceId?: string | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  usageLimit?: number | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  perCustomerLimit?: number | null;
}

// Any subset of the editable fields (§4.3). An omitted field keeps its
// value. `null` clears an optional field (removing that condition) and is
// refused for a required one. Never `status` or `redemptionCount`. Written
// out rather than `PartialType(CreatePromotionInput)`, because PartialType
// would make the required fields accept `null`.
@InputType()
export class UpdatePromotionInput {
  @Field(() => String, { nullable: true })
  @Transform(trim)
  @ValidateIf(isProvided)
  @IsString()
  @MinLength(1)
  @MaxLength(PROMOTION_NAME_MAX_LENGTH)
  name?: string;

  @Field(() => String, { nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(PROMOTION_CODE_MIN_LENGTH)
  @MaxLength(PROMOTION_CODE_MAX_LENGTH)
  @Matches(CODE_PATTERN)
  code?: string | null;

  @Field(() => PromotionDiscountType, { nullable: true })
  @ValidateIf(isProvided)
  @IsEnum(PromotionDiscountType)
  discountType?: PromotionDiscountType;

  @Field(() => Int, { nullable: true })
  @ValidateIf(isProvided)
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  discountValue?: number;

  @Field(() => Date, { nullable: true })
  @ValidateIf(isProvided)
  @IsDate()
  startsAt?: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  @IsDate()
  endsAt?: Date | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  minOrderAmountMinorUnits?: number | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  minWeightGrams?: number | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  serviceId?: string | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  usageLimit?: number | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT32)
  perCustomerLimit?: number | null;
}

export const EXACTLY_ONE_OF_CODE_OR_PROMOTION_ID =
  'Provide exactly one of code or promotionId';

// P10: exactly one of `code` or `promotionId`; both or neither is the
// validation 400. Checked on `laundryOrderId`, which is always present, so
// `@IsOptional()` on the two alternatives cannot skip it.
@ValidatorConstraint({ name: 'exactlyOneOfCodeOrPromotionId' })
class ExactlyOneOfCodeOrPromotionId implements ValidatorConstraintInterface {
  defaultMessage(): string {
    return EXACTLY_ONE_OF_CODE_OR_PROMOTION_ID;
  }

  validate(_value: unknown, args: ValidationArguments): boolean {
    const input = args.object as {
      code?: string | null;
      promotionId?: string | null;
    };
    const hasCode = input.code !== undefined && input.code !== null;
    const hasId = input.promotionId !== undefined && input.promotionId !== null;
    return hasCode !== hasId;
  }
}

// `applyPromotionToLaundryOrder` (§4.5; P6, P10): by code or by selection.
// `code` is 1–`PROMOTION_APPLY_CODE_MAX_LENGTH` characters after trimming,
// with no format check, so an unknown code of any shape is
// `PROMOTION_CODE_UNKNOWN` (rule 2). An empty, whitespace-only or longer
// code is the validation 400.
@InputType()
export class ApplyPromotionToLaundryOrderInput {
  @Field(() => ID)
  @IsString()
  @Validate(ExactlyOneOfCodeOrPromotionId)
  laundryOrderId!: string;

  @Field(() => String, { nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROMOTION_APPLY_CODE_MAX_LENGTH)
  code?: string | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  promotionId?: string | null;
}
