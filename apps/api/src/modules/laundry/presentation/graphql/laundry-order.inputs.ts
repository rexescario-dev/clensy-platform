import { Field, ID, InputType, Int } from '@nestjs/graphql';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { LaundryLogisticsLegInput } from '../../../logistics/presentation/graphql/logistics.inputs';
import { LaundryFulfillmentType } from '../../domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';

// `@IsString()` (not `@IsUUID()`) on id fields — the `CreateBookingInput`
// convention: existence is the server-side `NotFoundException` check's job,
// not this DTO's, and `@IsUUID()` rejects this project's deterministic
// non-v4 seed ids.

@InputType()
export class ReceiveLaundryOrderInput {
  @Field(() => ID)
  @IsString()
  customerId!: string;

  @Field(() => LaundryFulfillmentType)
  @IsEnum(LaundryFulfillmentType)
  fulfillmentType!: LaundryFulfillmentType;

  // Amendment #42 §10 (plan decision o): defaults to `DROP_OFF`, so existing
  // clients keep working.
  @Field(() => LaundryIntakeMethod, {
    defaultValue: LaundryIntakeMethod.DROP_OFF,
  })
  @IsOptional()
  @IsEnum(LaundryIntakeMethod)
  intakeMethod?: LaundryIntakeMethod;

  // Required when `intakeMethod` is `COLLECTION`, refused otherwise (the
  // service checks presence, plan decision q).
  @Field(() => LaundryLogisticsLegInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => LaundryLogisticsLegInput)
  collection?: LaundryLogisticsLegInput;

  // Required when `fulfillmentType` is `DELIVERY`, refused otherwise.
  @Field(() => LaundryLogisticsLegInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => LaundryLogisticsLegInput)
  returnDelivery?: LaundryLogisticsLegInput;
}

@InputType()
export class WeighLaundryOrderInput {
  @Field(() => ID)
  @IsString()
  orderId!: string;

  // At least one gram (Amendment #164 §8.4.1). Stored 0-gram orders are
  // not rewritten; the rule applies to new weigh calls.
  @Field(() => Int)
  @IsInt()
  @Min(1)
  weightGrams!: number;
}

@InputType()
export class LaundryOrderAddOnInput {
  @Field(() => ID)
  @IsString()
  addOnId!: string;

  // Honoured only when the resolved rule's unit is PER_ITEM (spec §4.5 3a).
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

@InputType()
export class PriceLaundryOrderInput {
  @Field(() => ID)
  @IsString()
  orderId!: string;

  @Field(() => ID)
  @IsString()
  baseServiceId!: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  baseQuantity?: number;

  @Field(() => [LaundryOrderAddOnInput])
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LaundryOrderAddOnInput)
  addOns!: LaundryOrderAddOnInput[];
}

@InputType()
export class LaundryOrderRefInput {
  @Field(() => ID)
  @IsString()
  orderId!: string;
}
