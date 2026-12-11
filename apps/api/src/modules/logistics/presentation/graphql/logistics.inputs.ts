import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ADDRESS_LIMITS } from '../../domain/laundry-logistics-address';
import { MAX_FEE_MINOR_UNITS } from '../../domain/laundry-logistics-fee';

// Laundry Logistics spec §4.3, §4.5, §4.9; plan decision o.
//
// `@IsString()` (not `@IsUUID()`) on id fields — the `CreateBookingInput`
// convention: existence is the service's `NotFoundException` check.
//
// Address strings are trimmed first (`@Transform`), then measured by
// `@MaxLength` (which counts a surrogate pair as one character, as the
// domain counts code points, decision p), so a padded value that fits after
// trimming is not refused here. Nothing truncates: a value over a maximum is
// refused. Minimums (a required field empty after trimming) are the
// domain's job (`normalizeAddressSnapshot`), which re-runs every rule, so a
// copied property gets the same rules.

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

@InputType()
export class LaundryLogisticsAddressInput {
  @Field()
  @Transform(trim)
  @IsString()
  @MaxLength(ADDRESS_LIMITS.addressLabel)
  addressLabel!: string;

  @Field()
  @Transform(trim)
  @IsString()
  @MaxLength(ADDRESS_LIMITS.addressLine1)
  addressLine1!: string;

  @Field(() => String, { nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_LIMITS.addressLine2)
  addressLine2?: string | null;

  @Field()
  @Transform(trim)
  @IsString()
  @MaxLength(ADDRESS_LIMITS.city)
  city!: string;

  @Field()
  @Transform(trim)
  @IsString()
  @MaxLength(ADDRESS_LIMITS.region)
  region!: string;

  @Field()
  @Transform(trim)
  @IsString()
  @MaxLength(ADDRESS_LIMITS.postalCode)
  postalCode!: string;

  @Field(() => String, { nullable: true })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(ADDRESS_LIMITS.accessNotes)
  accessNotes?: string | null;
}

// A leg-create input (spec §4.5 "create"): exactly one of `propertyId` /
// `address`, checked by the leg writer (`BadRequestException`).
@InputType()
export class LaundryLogisticsLegInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  propertyId?: string;

  @Field(() => LaundryLogisticsAddressInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => LaundryLogisticsAddressInput)
  address?: LaundryLogisticsAddressInput;

  @Field(() => Int)
  @IsInt()
  @Min(0)
  @Max(MAX_FEE_MINOR_UNITS)
  feeMinorUnits!: number;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  @IsDate()
  scheduledAt?: Date | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  assignedStaffId?: string | null;
}

@InputType()
export class CreateLaundryReturnDeliveryLegInput extends LaundryLogisticsLegInput {
  @Field(() => ID)
  @IsString()
  laundryOrderId!: string;
}

@InputType()
export class LaundryLogisticsLegRefInput {
  @Field(() => ID)
  @IsString()
  legId!: string;
}

@InputType()
export class ScheduleLaundryLogisticsLegInput extends LaundryLogisticsLegRefInput {
  @Field()
  @IsDate()
  scheduledAt!: Date;
}

// `assignedStaffId: null` unassigns. The field must be sent: an omitted
// value is refused rather than read as an unassignment.
@InputType()
export class AssignLaundryLogisticsStaffInput extends LaundryLogisticsLegRefInput {
  @Field(() => ID, { nullable: true })
  @ValidateIf((_input, value) => value !== null)
  @IsString()
  assignedStaffId!: string | null;
}

// Fail and cancel (spec §4.5). The service trims the reason and checks its
// length (1–500 code points, `normalizeLegReason`).
@InputType()
export class LaundryLogisticsReasonInput extends LaundryLogisticsLegRefInput {
  @Field()
  @IsString()
  reason!: string;
}

@InputType()
export class ChangeLaundryLogisticsFeeInput extends LaundryLogisticsLegRefInput {
  @Field(() => Int)
  @IsInt()
  @Min(0)
  @Max(MAX_FEE_MINOR_UNITS)
  feeMinorUnits!: number;
}
