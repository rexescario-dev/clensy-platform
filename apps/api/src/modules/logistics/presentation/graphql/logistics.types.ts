import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsEventType as LaundryLogisticsEventKind } from '../../domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';

registerEnumType(LaundryLogisticsDirection, {
  name: 'LaundryLogisticsDirection',
});
registerEnumType(LaundryLogisticsStatus, { name: 'LaundryLogisticsStatus' });
registerEnumType(LaundryLogisticsEventKind, {
  name: 'LaundryLogisticsEventType',
});

// Laundry Logistics spec §4.9; plan decision m. Plain object types served
// by the custom roots of `LogisticsResolver`, not nestjs-query DTOs: the
// service loads legs, events and the staff map in tenant-scoped queries and
// `mappers.ts` builds the tree, so no field has a resolver of its own.
// `tenantId` is exposed on none of them (the laundry/billing Case 0 rule).

// `{ id, email, isActive }` of an assigned or acting staff account (spec
// §4.9); `isActive: false` marks an account disabled since.
@ObjectType('LaundryLogisticsStaff')
export class LaundryLogisticsStaffType {
  @Field(() => ID)
  id!: string;

  @Field()
  email!: string;

  @Field()
  isActive!: boolean;
}

// An entry of `assignableLaundryLogisticsStaff` (spec §4.9).
@ObjectType('StaffOption')
export class StaffOptionType {
  @Field(() => ID)
  id!: string;

  @Field()
  email!: string;
}

// The address snapshot (spec §4.3), fixed at creation.
@ObjectType('LaundryLogisticsAddress')
export class LaundryLogisticsAddressType {
  @Field()
  addressLabel!: string;

  @Field()
  addressLine1!: string;

  @Field(() => String, { nullable: true })
  addressLine2!: string | null;

  @Field()
  city!: string;

  @Field()
  region!: string;

  @Field()
  postalCode!: string;

  @Field(() => String, { nullable: true })
  accessNotes!: string | null;
}

// One history row (spec §4.6): the leg's state after the change.
@ObjectType('LaundryLogisticsEvent')
export class LaundryLogisticsEventType {
  @Field(() => ID)
  id!: string;

  @Field(() => Int)
  sequence!: number;

  @Field(() => LaundryLogisticsEventKind)
  type!: LaundryLogisticsEventKind;

  @Field(() => LaundryLogisticsStatus)
  status!: LaundryLogisticsStatus;

  @Field(() => Date, { nullable: true })
  scheduledAt!: Date | null;

  @Field(() => LaundryLogisticsStaffType, { nullable: true })
  assignedStaff!: LaundryLogisticsStaffType | null;

  @Field(() => Int)
  feeMinorUnits!: number;

  @Field(() => String, { nullable: true })
  reason!: string | null;

  @Field(() => LaundryLogisticsStaffType)
  actorStaff!: LaundryLogisticsStaffType;

  @Field()
  occurredAt!: Date;
}

// A leg (spec §4.2) with its history, oldest first.
@ObjectType('LaundryLogistics')
export class LaundryLogisticsType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  laundryOrderId!: string;

  @Field(() => LaundryLogisticsDirection)
  direction!: LaundryLogisticsDirection;

  @Field(() => LaundryLogisticsAddressType)
  address!: LaundryLogisticsAddressType;

  @Field(() => ID, { nullable: true })
  sourcePropertyId!: string | null;

  @Field(() => Int)
  feeMinorUnits!: number;

  @Field(() => Date, { nullable: true })
  scheduledAt!: Date | null;

  @Field(() => LaundryLogisticsStaffType, { nullable: true })
  assignedStaff!: LaundryLogisticsStaffType | null;

  @Field(() => LaundryLogisticsStatus)
  status!: LaundryLogisticsStatus;

  @Field(() => Date, { nullable: true })
  completedAt!: Date | null;

  @Field(() => String, { nullable: true })
  lastFailureReason!: string | null;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field(() => [LaundryLogisticsEventType])
  events!: LaundryLogisticsEventType[];
}
