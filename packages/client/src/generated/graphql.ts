/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type AddOnFilter = {
  active?: BooleanFieldComparison | null | undefined;
  and?: Array<AddOnFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  name?: StringFieldComparison | null | undefined;
  or?: Array<AddOnFilter> | null | undefined;
};

export type AddOnSort = {
  direction: SortDirection;
  field: AddOnSortFields;
  nulls?: SortNulls | null | undefined;
};

export type AddOnSortFields =
  | 'active'
  | 'createdAt'
  | 'id'
  | 'name';

export type AdminScope =
  | 'PLATFORM'
  | 'TENANT';

export type ApplyPromotionToLaundryOrderInput = {
  code?: string | null | undefined;
  laundryOrderId: string | number;
  promotionId?: string | number | null | undefined;
};

export type AssignLaundryLogisticsStaffInput = {
  assignedStaffId?: string | number | null | undefined;
  legId: string | number;
};

export type AssignTeamToJobInput = {
  jobId: string | number;
  teamId: string | number;
};

export type BookingFilter = {
  and?: Array<BookingFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  customer?: BookingFilterCustomerFilter | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<BookingFilter> | null | undefined;
  property?: BookingFilterPropertyFilter | null | undefined;
  scheduledAt?: DateFieldComparison | null | undefined;
  service?: BookingFilterServiceFilter | null | undefined;
  status?: BookingStatusFilterComparison | null | undefined;
  team?: BookingFilterTeamFilter | null | undefined;
};

export type BookingFilterCustomerFilter = {
  and?: Array<BookingFilterCustomerFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  email?: StringFieldComparison | null | undefined;
  fullName?: StringFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<BookingFilterCustomerFilter> | null | undefined;
  phone?: StringFieldComparison | null | undefined;
};

export type BookingFilterPropertyFilter = {
  addressLine1?: StringFieldComparison | null | undefined;
  and?: Array<BookingFilterPropertyFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  customerId?: IdFilterComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<BookingFilterPropertyFilter> | null | undefined;
};

export type BookingFilterServiceFilter = {
  active?: BooleanFieldComparison | null | undefined;
  and?: Array<BookingFilterServiceFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  name?: StringFieldComparison | null | undefined;
  or?: Array<BookingFilterServiceFilter> | null | undefined;
};

export type BookingFilterTeamFilter = {
  and?: Array<BookingFilterTeamFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  name?: StringFieldComparison | null | undefined;
  or?: Array<BookingFilterTeamFilter> | null | undefined;
};

export type BookingSort = {
  direction: SortDirection;
  field: BookingSortFields;
  nulls?: SortNulls | null | undefined;
};

export type BookingSortFields =
  | 'createdAt'
  | 'id'
  | 'scheduledAt'
  | 'status';

export type BookingStatus =
  | 'CANCELLED'
  | 'COMPLETED'
  | 'CONFIRMED'
  | 'PENDING';

export type BookingStatusFilterComparison = {
  eq?: BookingStatus | null | undefined;
  gt?: BookingStatus | null | undefined;
  gte?: BookingStatus | null | undefined;
  iLike?: BookingStatus | null | undefined;
  in?: Array<BookingStatus> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: BookingStatus | null | undefined;
  lt?: BookingStatus | null | undefined;
  lte?: BookingStatus | null | undefined;
  neq?: BookingStatus | null | undefined;
  notILike?: BookingStatus | null | undefined;
  notIn?: Array<BookingStatus> | null | undefined;
  notLike?: BookingStatus | null | undefined;
};

export type BooleanFieldComparison = {
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
};

export type ChangeLaundryLogisticsFeeInput = {
  feeMinorUnits: number;
  legId: string | number;
};

export type CleanerFilter = {
  and?: Array<CleanerFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  email?: StringFieldComparison | null | undefined;
  fullName?: StringFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<CleanerFilter> | null | undefined;
};

export type CleanerSort = {
  direction: SortDirection;
  field: CleanerSortFields;
  nulls?: SortNulls | null | undefined;
};

export type CleanerSortFields =
  | 'createdAt'
  | 'email'
  | 'fullName'
  | 'id';

export type CleaningJobFilter = {
  and?: Array<CleaningJobFilter> | null | undefined;
  booking?: CleaningJobFilterBookingFilter | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<CleaningJobFilter> | null | undefined;
  scheduledAt?: DateFieldComparison | null | undefined;
  status?: JobStatusFilterComparison | null | undefined;
};

export type CleaningJobFilterBookingFilter = {
  and?: Array<CleaningJobFilterBookingFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<CleaningJobFilterBookingFilter> | null | undefined;
  scheduledAt?: DateFieldComparison | null | undefined;
  status?: BookingStatusFilterComparison | null | undefined;
};

export type CleaningJobSort = {
  direction: SortDirection;
  field: CleaningJobSortFields;
  nulls?: SortNulls | null | undefined;
};

export type CleaningJobSortFields =
  | 'createdAt'
  | 'id'
  | 'scheduledAt'
  | 'status';

export type CompleteChecklistItemInput = {
  itemId: string | number;
  jobId: string | number;
};

export type CompleteJobInput = {
  id: string | number;
};

export type CreateAddOnInput = {
  description?: string | null | undefined;
  name: string;
  priceMinorUnits: number;
};

export type CreateAdminInput = {
  email: string;
  password: string;
  role: Role;
};

export type CreateBookingInput = {
  customerId: string | number;
  propertyId: string | number;
  scheduledAt: unknown;
  serviceId: string | number;
  teamId?: string | number | null | undefined;
};

export type CreateCleanerInput = {
  email: string;
  fullName: string;
  notes?: string | null | undefined;
  phone: string;
};

export type CreateCustomerInput = {
  email: string;
  fullName: string;
  notes?: string | null | undefined;
  phone: string;
};

export type CreateJobFromBookingInput = {
  bookingId: string | number;
};

export type CreateLaundryReturnDeliveryLegInput = {
  address?: LaundryLogisticsAddressInput | null | undefined;
  assignedStaffId?: string | number | null | undefined;
  feeMinorUnits: number;
  laundryOrderId: string | number;
  propertyId?: string | number | null | undefined;
  scheduledAt?: unknown;
};

export type CreatePricingRuleInput = {
  addOnId?: string | number | null | undefined;
  effectiveFrom?: unknown;
  minimumChargeMinorUnits?: number | null | undefined;
  priceMinorUnits: number;
  serviceId?: string | number | null | undefined;
  unit?: PricingUnit | null | undefined;
};

export type CreatePromotionInput = {
  code?: string | null | undefined;
  discountType: PromotionDiscountType;
  discountValue: number;
  endsAt?: unknown;
  minOrderAmountMinorUnits?: number | null | undefined;
  minWeightGrams?: number | null | undefined;
  name: string;
  perCustomerLimit?: number | null | undefined;
  serviceId?: string | number | null | undefined;
  startsAt: unknown;
  usageLimit?: number | null | undefined;
};

export type CreatePropertyInput = {
  accessNotes?: string | null | undefined;
  addressLine1: string;
  addressLine2?: string | null | undefined;
  city: string;
  label: string;
  postalCode: string;
  region: string;
};

export type CreateServiceInput = {
  description?: string | null | undefined;
  durationMinutes: number;
  name: string;
};

export type CreateTeamInput = {
  name: string;
};

export type CustomerFilter = {
  and?: Array<CustomerFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  email?: StringFieldComparison | null | undefined;
  fullName?: StringFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<CustomerFilter> | null | undefined;
  phone?: StringFieldComparison | null | undefined;
};

export type CustomerSort = {
  direction: SortDirection;
  field: CustomerSortFields;
  nulls?: SortNulls | null | undefined;
};

export type CustomerSortFields =
  | 'createdAt'
  | 'email'
  | 'fullName'
  | 'id'
  | 'phone';

export type DateFieldComparison = {
  between?: DateFieldComparisonBetween | null | undefined;
  eq?: unknown;
  gt?: unknown;
  gte?: unknown;
  in?: Array<unknown> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  lt?: unknown;
  lte?: unknown;
  neq?: unknown;
  notBetween?: DateFieldComparisonBetween | null | undefined;
  notIn?: Array<unknown> | null | undefined;
};

export type DateFieldComparisonBetween = {
  lower: unknown;
  upper: unknown;
};

export type GenerateInvoiceFromOrderInput = {
  laundryOrderId: string | number;
  paymentTerms: InvoicePaymentTerms;
};

export type IdFilterComparison = {
  eq?: string | number | null | undefined;
  gt?: string | number | null | undefined;
  gte?: string | number | null | undefined;
  iLike?: string | number | null | undefined;
  in?: Array<string | number> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: string | number | null | undefined;
  lt?: string | number | null | undefined;
  lte?: string | number | null | undefined;
  neq?: string | number | null | undefined;
  notILike?: string | number | null | undefined;
  notIn?: Array<string | number> | null | undefined;
  notLike?: string | number | null | undefined;
};

export type InvoiceLineKind =
  | 'COLLECTION_FEE'
  | 'ORDER_LINE'
  | 'RETURN_DELIVERY_FEE';

export type InvoicePaymentStatus =
  | 'OVERPAID'
  | 'PAID'
  | 'PARTIALLY_PAID'
  | 'REFUNDED'
  | 'UNPAID'
  | 'VOID';

export type InvoicePaymentTerms =
  | 'PAY_NOW'
  | 'PAY_ON_COMPLETION'
  | 'PAY_ON_DELIVERY';

export type InvoiceSort = {
  direction: SortDirection;
  field: InvoiceSortFields;
  nulls?: SortNulls | null | undefined;
};

export type InvoiceSortFields =
  | 'createdAt'
  | 'customerId'
  | 'id'
  | 'invoiceNumber'
  | 'issueDate'
  | 'laundryOrderId'
  | 'paymentStatus';

export type JobStatus =
  | 'COMPLETED'
  | 'IN_PROGRESS'
  | 'PENDING';

export type JobStatusFilterComparison = {
  eq?: JobStatus | null | undefined;
  gt?: JobStatus | null | undefined;
  gte?: JobStatus | null | undefined;
  iLike?: JobStatus | null | undefined;
  in?: Array<JobStatus> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: JobStatus | null | undefined;
  lt?: JobStatus | null | undefined;
  lte?: JobStatus | null | undefined;
  neq?: JobStatus | null | undefined;
  notILike?: JobStatus | null | undefined;
  notIn?: Array<JobStatus> | null | undefined;
  notLike?: JobStatus | null | undefined;
};

export type LaundryCustomerRankingOrder =
  | 'MONEY_KEPT'
  | 'ORDERS';

export type LaundryFulfillmentType =
  | 'DELIVERY'
  | 'PICKUP';

export type LaundryFulfillmentTypeFilterComparison = {
  eq?: LaundryFulfillmentType | null | undefined;
  gt?: LaundryFulfillmentType | null | undefined;
  gte?: LaundryFulfillmentType | null | undefined;
  iLike?: LaundryFulfillmentType | null | undefined;
  in?: Array<LaundryFulfillmentType> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: LaundryFulfillmentType | null | undefined;
  lt?: LaundryFulfillmentType | null | undefined;
  lte?: LaundryFulfillmentType | null | undefined;
  neq?: LaundryFulfillmentType | null | undefined;
  notILike?: LaundryFulfillmentType | null | undefined;
  notIn?: Array<LaundryFulfillmentType> | null | undefined;
  notLike?: LaundryFulfillmentType | null | undefined;
};

export type LaundryIntakeMethod =
  | 'COLLECTION'
  | 'DROP_OFF';

export type LaundryIntakeMethodFilterComparison = {
  eq?: LaundryIntakeMethod | null | undefined;
  gt?: LaundryIntakeMethod | null | undefined;
  gte?: LaundryIntakeMethod | null | undefined;
  iLike?: LaundryIntakeMethod | null | undefined;
  in?: Array<LaundryIntakeMethod> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: LaundryIntakeMethod | null | undefined;
  lt?: LaundryIntakeMethod | null | undefined;
  lte?: LaundryIntakeMethod | null | undefined;
  neq?: LaundryIntakeMethod | null | undefined;
  notILike?: LaundryIntakeMethod | null | undefined;
  notIn?: Array<LaundryIntakeMethod> | null | undefined;
  notLike?: LaundryIntakeMethod | null | undefined;
};

export type LaundryLogisticsAddressInput = {
  accessNotes?: string | null | undefined;
  addressLabel: string;
  addressLine1: string;
  addressLine2?: string | null | undefined;
  city: string;
  postalCode: string;
  region: string;
};

export type LaundryLogisticsDirection =
  | 'COLLECTION'
  | 'RETURN_DELIVERY';

export type LaundryLogisticsEventType =
  | 'CANCELLED'
  | 'COMPLETED'
  | 'CREATED'
  | 'EN_ROUTE'
  | 'FAILED'
  | 'FEE_CHANGED'
  | 'RESCHEDULED'
  | 'SCHEDULED'
  | 'STAFF_ASSIGNED'
  | 'STAFF_UNASSIGNED';

export type LaundryLogisticsLegInput = {
  address?: LaundryLogisticsAddressInput | null | undefined;
  assignedStaffId?: string | number | null | undefined;
  feeMinorUnits: number;
  propertyId?: string | number | null | undefined;
  scheduledAt?: unknown;
};

export type LaundryLogisticsLegRefInput = {
  legId: string | number;
};

export type LaundryLogisticsReasonInput = {
  legId: string | number;
  reason: string;
};

export type LaundryLogisticsStatus =
  | 'CANCELLED'
  | 'COMPLETED'
  | 'EN_ROUTE'
  | 'FAILED'
  | 'SCHEDULED'
  | 'UNSCHEDULED';

export type LaundryOrderAddOnInput = {
  addOnId: string | number;
  quantity?: number | null | undefined;
};

export type LaundryOrderFilter = {
  and?: Array<LaundryOrderFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  customer?: LaundryOrderFilterCustomerFilter | null | undefined;
  customerId?: IdFilterComparison | null | undefined;
  fulfillmentType?: LaundryFulfillmentTypeFilterComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  intakeMethod?: LaundryIntakeMethodFilterComparison | null | undefined;
  or?: Array<LaundryOrderFilter> | null | undefined;
  status?: LaundryOrderStatusFilterComparison | null | undefined;
};

export type LaundryOrderFilterCustomerFilter = {
  and?: Array<LaundryOrderFilterCustomerFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  email?: StringFieldComparison | null | undefined;
  fullName?: StringFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<LaundryOrderFilterCustomerFilter> | null | undefined;
  phone?: StringFieldComparison | null | undefined;
};

export type LaundryOrderRefInput = {
  orderId: string | number;
};

export type LaundryOrderSort = {
  direction: SortDirection;
  field: LaundryOrderSortFields;
  nulls?: SortNulls | null | undefined;
};

export type LaundryOrderSortFields =
  | 'createdAt'
  | 'customerId'
  | 'fulfillmentType'
  | 'id'
  | 'intakeMethod'
  | 'status';

export type LaundryOrderStatus =
  | 'AWAITING_COLLECTION'
  | 'AWAITING_DELIVERY'
  | 'AWAITING_PAYMENT'
  | 'AWAITING_PICKUP'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'DAMAGED'
  | 'LOST'
  | 'PAID'
  | 'PRICED'
  | 'PROCESSING'
  | 'READY'
  | 'RECEIVED'
  | 'REFUNDED'
  | 'REJECTED'
  | 'WEIGHED';

export type LaundryOrderStatusFilterComparison = {
  eq?: LaundryOrderStatus | null | undefined;
  gt?: LaundryOrderStatus | null | undefined;
  gte?: LaundryOrderStatus | null | undefined;
  iLike?: LaundryOrderStatus | null | undefined;
  in?: Array<LaundryOrderStatus> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: LaundryOrderStatus | null | undefined;
  lt?: LaundryOrderStatus | null | undefined;
  lte?: LaundryOrderStatus | null | undefined;
  neq?: LaundryOrderStatus | null | undefined;
  notILike?: LaundryOrderStatus | null | undefined;
  notIn?: Array<LaundryOrderStatus> | null | undefined;
  notLike?: LaundryOrderStatus | null | undefined;
};

export type LaundryReportGranularity =
  | 'DAY'
  | 'MONTH'
  | 'WEEK';

export type LoginInput = {
  email: string;
  password: string;
};

export type OffsetPaging = {
  /** Limit the number of records returned */
  limit?: number | null | undefined;
  /** Offset to start returning records from */
  offset?: number | null | undefined;
};

export type PaymentMethod =
  | 'BANK_TRANSFER'
  | 'CARD'
  | 'CASH'
  | 'GCASH'
  | 'MAYA'
  | 'OTHER';

export type PaymentRecordStatus =
  | 'COMPLETED'
  | 'FAILED'
  | 'PENDING';

export type PaymentType =
  | 'PAYMENT'
  | 'REFUND';

export type PriceLaundryOrderInput = {
  addOns: Array<LaundryOrderAddOnInput>;
  baseQuantity?: number | null | undefined;
  baseServiceId: string | number;
  orderId: string | number;
};

export type PricingUnit =
  | 'FLAT'
  | 'PER_ITEM'
  | 'PER_KG'
  | 'PER_SERVICE';

export type PromotionDerivedState =
  | 'ENDED'
  | 'INACTIVE'
  | 'RUNNING'
  | 'SCHEDULED'
  | 'USED_UP';

export type PromotionDiscountType =
  | 'FIXED_AMOUNT'
  | 'PERCENTAGE';

export type PromotionFilter = {
  and?: Array<PromotionFilter> | null | undefined;
  code?: StringFieldComparison | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  name?: StringFieldComparison | null | undefined;
  or?: Array<PromotionFilter> | null | undefined;
  startsAt?: DateFieldComparison | null | undefined;
  status?: PromotionStatusFilterComparison | null | undefined;
};

export type PromotionSort = {
  direction: SortDirection;
  field: PromotionSortFields;
  nulls?: SortNulls | null | undefined;
};

export type PromotionSortFields =
  | 'code'
  | 'createdAt'
  | 'id'
  | 'name'
  | 'startsAt'
  | 'status';

export type PromotionStatus =
  | 'ACTIVE'
  | 'INACTIVE';

export type PromotionStatusFilterComparison = {
  eq?: PromotionStatus | null | undefined;
  gt?: PromotionStatus | null | undefined;
  gte?: PromotionStatus | null | undefined;
  iLike?: PromotionStatus | null | undefined;
  in?: Array<PromotionStatus> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: PromotionStatus | null | undefined;
  lt?: PromotionStatus | null | undefined;
  lte?: PromotionStatus | null | undefined;
  neq?: PromotionStatus | null | undefined;
  notILike?: PromotionStatus | null | undefined;
  notIn?: Array<PromotionStatus> | null | undefined;
  notLike?: PromotionStatus | null | undefined;
};

export type PropertyFilter = {
  addressLine1?: StringFieldComparison | null | undefined;
  and?: Array<PropertyFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  customerId?: IdFilterComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  or?: Array<PropertyFilter> | null | undefined;
};

export type ReceiveLaundryOrderInput = {
  collection?: LaundryLogisticsLegInput | null | undefined;
  customerId: string | number;
  fulfillmentType: LaundryFulfillmentType;
  intakeMethod?: LaundryIntakeMethod;
  returnDelivery?: LaundryLogisticsLegInput | null | undefined;
};

export type RecordInvoicePaymentInput = {
  amountMinorUnits: number;
  idempotencyKey: string | number;
  invoiceId: string | number;
  method: PaymentMethod;
  paidAt?: unknown;
  reference?: string | null | undefined;
};

export type RefundInvoicePaymentInput = {
  amountMinorUnits: number;
  idempotencyKey: string | number;
  method: PaymentMethod;
  paidAt?: unknown;
  paymentId: string | number;
  reference?: string | null | undefined;
};

export type Role =
  | 'ANALYST'
  | 'CUSTOMER_SUPPORT'
  | 'FINANCE'
  | 'OPS_MANAGER'
  | 'SCHEDULER'
  | 'SUPER_ADMIN'
  | 'TENANT_OWNER';

export type ScheduleLaundryLogisticsLegInput = {
  legId: string | number;
  scheduledAt: unknown;
};

export type ServiceFilter = {
  active?: BooleanFieldComparison | null | undefined;
  and?: Array<ServiceFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  name?: StringFieldComparison | null | undefined;
  or?: Array<ServiceFilter> | null | undefined;
};

export type ServiceSort = {
  direction: SortDirection;
  field: ServiceSortFields;
  nulls?: SortNulls | null | undefined;
};

export type ServiceSortFields =
  | 'active'
  | 'createdAt'
  | 'id'
  | 'name';

/** Sort Directions */
export type SortDirection =
  | 'ASC'
  | 'DESC';

/** Sort Nulls Options */
export type SortNulls =
  | 'NULLS_FIRST'
  | 'NULLS_LAST';

export type StringFieldComparison = {
  eq?: string | null | undefined;
  gt?: string | null | undefined;
  gte?: string | null | undefined;
  iLike?: string | null | undefined;
  in?: Array<string> | null | undefined;
  is?: boolean | null | undefined;
  isNot?: boolean | null | undefined;
  like?: string | null | undefined;
  lt?: string | null | undefined;
  lte?: string | null | undefined;
  neq?: string | null | undefined;
  notILike?: string | null | undefined;
  notIn?: Array<string> | null | undefined;
  notLike?: string | null | undefined;
};

export type TeamFilter = {
  and?: Array<TeamFilter> | null | undefined;
  createdAt?: DateFieldComparison | null | undefined;
  id?: IdFilterComparison | null | undefined;
  name?: StringFieldComparison | null | undefined;
  or?: Array<TeamFilter> | null | undefined;
};

export type TeamSort = {
  direction: SortDirection;
  field: TeamSortFields;
  nulls?: SortNulls | null | undefined;
};

export type TeamSortFields =
  | 'createdAt'
  | 'id'
  | 'name';

export type UpdateAddOnInput = {
  active?: boolean | null | undefined;
  description?: string | null | undefined;
  name?: string | null | undefined;
  priceMinorUnits?: number | null | undefined;
};

export type UpdateBookingInput = {
  id: string | number;
  scheduledAt?: unknown;
  status?: BookingStatus | null | undefined;
  teamId?: string | number | null | undefined;
};

export type UpdateCleanerInput = {
  email?: string | null | undefined;
  fullName?: string | null | undefined;
  notes?: string | null | undefined;
  phone?: string | null | undefined;
};

export type UpdateCustomerInput = {
  email?: string | null | undefined;
  fullName?: string | null | undefined;
  notes?: string | null | undefined;
  phone?: string | null | undefined;
};

export type UpdatePromotionInput = {
  code?: string | null | undefined;
  discountType?: PromotionDiscountType | null | undefined;
  discountValue?: number | null | undefined;
  endsAt?: unknown;
  minOrderAmountMinorUnits?: number | null | undefined;
  minWeightGrams?: number | null | undefined;
  name?: string | null | undefined;
  perCustomerLimit?: number | null | undefined;
  serviceId?: string | number | null | undefined;
  startsAt?: unknown;
  usageLimit?: number | null | undefined;
};

export type UpdatePropertyInput = {
  accessNotes?: string | null | undefined;
  addressLine1?: string | null | undefined;
  addressLine2?: string | null | undefined;
  city?: string | null | undefined;
  label?: string | null | undefined;
  postalCode?: string | null | undefined;
  region?: string | null | undefined;
};

export type UpdateServiceInput = {
  active?: boolean | null | undefined;
  description?: string | null | undefined;
  durationMinutes?: number | null | undefined;
  name?: string | null | undefined;
};

export type VoidInvoiceInput = {
  invoiceId: string | number;
  reason: string;
};

export type WeighLaundryOrderInput = {
  orderId: string | number;
  weightGrams: number;
};

export type AddOnsQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: AddOnFilter | null | undefined;
  sorting?: Array<AddOnSort> | AddOnSort | null | undefined;
}>;


export type AddOnsQuery = { addOns: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, name: string, description: string | null, priceMinorUnits: number, active: boolean }> } };

export type CreateAddOnMutationVariables = Exact<{
  input: CreateAddOnInput;
}>;


export type CreateAddOnMutation = { createAddOn: { id: string } };

export type UpdateAddOnMutationVariables = Exact<{
  id: string | number;
  input: UpdateAddOnInput;
}>;


export type UpdateAddOnMutation = { updateAddOn: { id: string } };

export type AdminsQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminsQuery = { admins: Array<{ id: string, email: string, role: Role, isActive: boolean, scope: AdminScope, tenantId: string | null }> };

export type InvoiceRowFragment = { id: string, invoiceNumber: string, totalMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, issueDate: unknown, customer: { id: string, fullName: string } };

export type InvoiceDetailFragment = { laundryOrderId: string, customerId: string, subtotalMinorUnits: number, discountMinorUnits: number, discountDescription: string | null, appliedPromotionId: string | null, amountPaidMinorUnits: number, paymentTerms: InvoicePaymentTerms, dueDate: unknown, createdAt: unknown, voidedAt: unknown, voidedByStaffId: string | null, voidReason: string | null, replacesInvoiceId: string | null, id: string, invoiceNumber: string, totalMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, issueDate: unknown, laundryOrder: { id: string }, lines: { nodes: Array<{ id: string, kind: InvoiceLineKind, description: string, unit: PricingUnit, quantity: number, rateMinorUnits: number, amountMinorUnits: number }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } };

export type InvoicesQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  sorting?: Array<InvoiceSort> | InvoiceSort | null | undefined;
}>;


export type InvoicesQuery = { invoices: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, invoiceNumber: string, totalMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, issueDate: unknown, customer: { id: string, fullName: string } }> } };

export type InvoiceQueryVariables = Exact<{
  id: string | number;
}>;


export type InvoiceQuery = { invoice: { laundryOrderId: string, customerId: string, subtotalMinorUnits: number, discountMinorUnits: number, discountDescription: string | null, appliedPromotionId: string | null, amountPaidMinorUnits: number, paymentTerms: InvoicePaymentTerms, dueDate: unknown, createdAt: unknown, voidedAt: unknown, voidedByStaffId: string | null, voidReason: string | null, replacesInvoiceId: string | null, id: string, invoiceNumber: string, totalMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, issueDate: unknown, laundryOrder: { id: string }, lines: { nodes: Array<{ id: string, kind: InvoiceLineKind, description: string, unit: PricingUnit, quantity: number, rateMinorUnits: number, amountMinorUnits: number }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } | null };

export type InvoiceForOrderQueryVariables = Exact<{
  laundryOrderId: string | number;
}>;


export type InvoiceForOrderQuery = { invoices: { nodes: Array<{ id: string, invoiceNumber: string, totalMinorUnits: number, amountPaidMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, paymentTerms: InvoicePaymentTerms, issueDate: unknown, voidedAt: unknown, voidedByStaffId: string | null, voidReason: string | null, replacesInvoiceId: string | null, discountMinorUnits: number, discountDescription: string | null }>, pageInfo: { hasNextPage: boolean | null } } };

export type ActiveInvoicesForOrdersQueryVariables = Exact<{
  laundryOrderIds: Array<string | number> | string | number;
}>;


export type ActiveInvoicesForOrdersQuery = { invoices: { nodes: Array<{ id: string, laundryOrderId: string, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, totalMinorUnits: number }> } };

export type GenerateInvoiceFromOrderMutationVariables = Exact<{
  input: GenerateInvoiceFromOrderInput;
}>;


export type GenerateInvoiceFromOrderMutation = { generateInvoiceFromOrder: { id: string, invoiceNumber: string, totalMinorUnits: number, paymentStatus: InvoicePaymentStatus } };

export type VoidInvoiceMutationVariables = Exact<{
  input: VoidInvoiceInput;
}>;


export type VoidInvoiceMutation = { voidInvoice: { laundryOrderId: string, customerId: string, subtotalMinorUnits: number, discountMinorUnits: number, discountDescription: string | null, appliedPromotionId: string | null, amountPaidMinorUnits: number, paymentTerms: InvoicePaymentTerms, dueDate: unknown, createdAt: unknown, voidedAt: unknown, voidedByStaffId: string | null, voidReason: string | null, replacesInvoiceId: string | null, id: string, invoiceNumber: string, totalMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, issueDate: unknown, laundryOrder: { id: string }, lines: { nodes: Array<{ id: string, kind: InvoiceLineKind, description: string, unit: PricingUnit, quantity: number, rateMinorUnits: number, amountMinorUnits: number }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type PaymentRowFragment = { id: string, invoiceId: string, type: PaymentType, method: PaymentMethod, amountMinorUnits: number, reference: string | null, status: PaymentRecordStatus, paidAt: unknown, refundedPaymentId: string | null, recordedByStaffId: string | null, createdAt: unknown, refundableMinorUnits: number | null };

export type InvoicePaymentsQueryVariables = Exact<{
  id: string | number;
  offset: number;
}>;


export type InvoicePaymentsQuery = { invoice: { id: string, totalMinorUnits: number, amountPaidMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, payments: { nodes: Array<{ id: string, invoiceId: string, type: PaymentType, method: PaymentMethod, amountMinorUnits: number, reference: string | null, status: PaymentRecordStatus, paidAt: unknown, refundedPaymentId: string | null, recordedByStaffId: string | null, createdAt: unknown, refundableMinorUnits: number | null }>, pageInfo: { hasNextPage: boolean | null } } } | null };

export type RecordInvoicePaymentMutationVariables = Exact<{
  input: RecordInvoicePaymentInput;
}>;


export type RecordInvoicePaymentMutation = { recordInvoicePayment: { id: string, invoiceId: string, type: PaymentType, method: PaymentMethod, amountMinorUnits: number, reference: string | null, status: PaymentRecordStatus, paidAt: unknown, refundedPaymentId: string | null, recordedByStaffId: string | null, createdAt: unknown, refundableMinorUnits: number | null, invoice: { id: string, amountPaidMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus } } };

export type RefundInvoicePaymentMutationVariables = Exact<{
  input: RefundInvoicePaymentInput;
}>;


export type RefundInvoicePaymentMutation = { refundInvoicePayment: { id: string, invoiceId: string, type: PaymentType, method: PaymentMethod, amountMinorUnits: number, reference: string | null, status: PaymentRecordStatus, paidAt: unknown, refundedPaymentId: string | null, recordedByStaffId: string | null, createdAt: unknown, refundableMinorUnits: number | null, invoice: { id: string, amountPaidMinorUnits: number, amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus } } };

export type BookingsQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: BookingFilter | null | undefined;
  sorting?: Array<BookingSort> | BookingSort | null | undefined;
}>;


export type BookingsQuery = { bookings: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, scheduledAt: unknown, status: BookingStatus, pricingSnapshot: { priceMinorUnits: number }, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }> } };

export type BookingQueryVariables = Exact<{
  id: string | number;
}>;


export type BookingQuery = { booking: { id: string, scheduledAt: unknown, status: BookingStatus, pricingSnapshot: { priceMinorUnits: number }, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null } };

export type CreateBookingMutationVariables = Exact<{
  createBookingInput: CreateBookingInput;
}>;


export type CreateBookingMutation = { createBooking: { id: string } };

export type UpdateBookingMutationVariables = Exact<{
  updateBookingInput: UpdateBookingInput;
}>;


export type UpdateBookingMutation = { updateBooking: { id: string } };

export type RemoveBookingMutationVariables = Exact<{
  id: string | number;
}>;


export type RemoveBookingMutation = { removeBooking: { id: string } };

export type CleanersQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: CleanerFilter | null | undefined;
  sorting?: Array<CleanerSort> | CleanerSort | null | undefined;
}>;


export type CleanersQuery = { cleaners: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, fullName: string, phone: string, email: string, team: { id: string, name: string } | null }> } };

export type CleanerQueryVariables = Exact<{
  id: string | number;
}>;


export type CleanerQuery = { cleaner: { id: string, fullName: string, phone: string, email: string, notes: string | null, team: { id: string, name: string } | null } | null };

export type CreateCleanerMutationVariables = Exact<{
  input: CreateCleanerInput;
}>;


export type CreateCleanerMutation = { createCleaner: { id: string } };

export type UpdateCleanerMutationVariables = Exact<{
  id: string | number;
  input: UpdateCleanerInput;
}>;


export type UpdateCleanerMutation = { updateCleaner: { id: string } };

export type AssignCleanerToTeamMutationVariables = Exact<{
  cleanerId: string | number;
  teamId: string | number;
}>;


export type AssignCleanerToTeamMutation = { assignCleanerToTeam: { id: string } };

export type CreateAdminMutationVariables = Exact<{
  createAdminInput: CreateAdminInput;
}>;


export type CreateAdminMutation = { createAdmin: { id: string, email: string, role: Role, isActive: boolean } };

export type CurrentAdminQueryVariables = Exact<{ [key: string]: never; }>;


export type CurrentAdminQuery = { currentAdmin: { id: string, role: Role, scope: AdminScope, tenantId: string | null, tenantLabelOverrides: { locale: string, roles: { ANALYST: string | null, CUSTOMER_SUPPORT: string | null, FINANCE: string | null, OPS_MANAGER: string | null, SCHEDULER: string | null, TENANT_OWNER: string | null } } | null } };

export type CustomersQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: CustomerFilter | null | undefined;
  sorting?: Array<CustomerSort> | CustomerSort | null | undefined;
}>;


export type CustomersQuery = { customers: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, fullName: string, email: string, phone: string }> } };

export type CustomersByExactEmailQueryVariables = Exact<{
  filter: CustomerFilter;
  paging?: OffsetPaging | null | undefined;
}>;


export type CustomersByExactEmailQuery = { customers: { nodes: Array<{ id: string, fullName: string, email: string, phone: string }> } };

export type CustomerQueryVariables = Exact<{
  id: string | number;
}>;


export type CustomerQuery = { customer: { id: string, fullName: string, email: string, phone: string, notes: string | null, properties: { nodes: Array<{ id: string, label: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }>, pageInfo: { hasNextPage: boolean | null } } } | null };

export type CreateCustomerMutationVariables = Exact<{
  input: CreateCustomerInput;
}>;


export type CreateCustomerMutation = { createCustomer: { id: string } };

export type UpdateCustomerMutationVariables = Exact<{
  id: string | number;
  input: UpdateCustomerInput;
}>;


export type UpdateCustomerMutation = { updateCustomer: { id: string } };

export type CustomerBalanceQueryVariables = Exact<{
  customerId: string | number;
}>;


export type CustomerBalanceQuery = { customerBalance: { outstandingMinorUnits: number, creditMinorUnits: number } | null };

export type CustomerLoyaltyQueryVariables = Exact<{
  customerId: string | number;
}>;


export type CustomerLoyaltyQuery = { customerLoyalty: { paidTransactionCount: number, lifetimeSpendMinorUnits: number } | null };

export type DisableAdminMutationVariables = Exact<{
  id: string | number;
}>;


export type DisableAdminMutation = { disableAdmin: { id: string, email: string, role: Role, isActive: boolean } };

export type JobFieldsFragment = { id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } };

export type JobsQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: CleaningJobFilter | null | undefined;
  sorting?: Array<CleaningJobSort> | CleaningJobSort | null | undefined;
}>;


export type JobsQuery = { jobs: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } }> } };

export type JobQueryVariables = Exact<{
  id: string | number;
}>;


export type JobQuery = { job: { id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } } | null };

export type JobByBookingQueryVariables = Exact<{
  bookingId: string | number;
}>;


export type JobByBookingQuery = { jobs: { nodes: Array<{ id: string }> } };

export type CreateJobFromBookingMutationVariables = Exact<{
  input: CreateJobFromBookingInput;
}>;


export type CreateJobFromBookingMutation = { createJobFromBooking: { id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } } };

export type AssignTeamToJobMutationVariables = Exact<{
  input: AssignTeamToJobInput;
}>;


export type AssignTeamToJobMutation = { assignTeamToJob: { id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } } };

export type CompleteChecklistItemMutationVariables = Exact<{
  input: CompleteChecklistItemInput;
}>;


export type CompleteChecklistItemMutation = { completeChecklistItem: { id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } } };

export type CompleteJobMutationVariables = Exact<{
  input: CompleteJobInput;
}>;


export type CompleteJobMutation = { completeJob: { id: string, scheduledAt: unknown, status: JobStatus, createdAt: unknown, updatedAt: unknown, booking: { id: string, scheduledAt: unknown, status: BookingStatus, customer: { id: string, fullName: string }, property: { id: string, addressLine1: string }, service: { id: string, name: string }, team: { id: string, name: string } | null }, team: { id: string, name: string } | null, checklist: { id: string, items: { nodes: Array<{ id: string, label: string, position: number, completed: boolean, completedAt: unknown }>, pageInfo: { hasNextPage: boolean | null } } } } };

export type LaundryOrderRowFragment = { id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, customer: { id: string, fullName: string } };

export type LaundryOrderDetailFragment = { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } };

export type LaundryOrdersQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: LaundryOrderFilter | null | undefined;
  sorting?: Array<LaundryOrderSort> | LaundryOrderSort | null | undefined;
}>;


export type LaundryOrdersQuery = { laundryOrders: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, customer: { id: string, fullName: string } }> } };

export type CustomerLaundryOrdersQueryVariables = Exact<{
  customerId: string | number;
  limit: number;
  offset: number;
}>;


export type CustomerLaundryOrdersQuery = { laundryOrders: { totalCount: number, nodes: Array<{ id: string, status: LaundryOrderStatus, totalMinorUnits: number | null, createdAt: unknown }> } };

export type LaundryOrderQueryVariables = Exact<{
  id: string | number;
}>;


export type LaundryOrderQuery = { laundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } | null };

export type PreviewLaundryOrderPriceQueryVariables = Exact<{
  input: PriceLaundryOrderInput;
}>;


export type PreviewLaundryOrderPriceQuery = { previewLaundryOrderPrice: { estimatedTotalMinorUnits: number, lines: Array<{ serviceId: string | null, addOnId: string | null, description: string, unit: PricingUnit, quantity: number, rateMinorUnits: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean }> } };

export type ReceiveLaundryOrderMutationVariables = Exact<{
  input: ReceiveLaundryOrderInput;
}>;


export type ReceiveLaundryOrderMutation = { receiveLaundryOrder: { id: string } };

export type WeighLaundryOrderMutationVariables = Exact<{
  input: WeighLaundryOrderInput;
}>;


export type WeighLaundryOrderMutation = { weighLaundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type PriceLaundryOrderMutationVariables = Exact<{
  input: PriceLaundryOrderInput;
}>;


export type PriceLaundryOrderMutation = { priceLaundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderAwaitingPaymentMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderAwaitingPaymentMutation = { markLaundryOrderAwaitingPayment: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderPaidMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderPaidMutation = { markLaundryOrderPaid: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type StartLaundryProcessingMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type StartLaundryProcessingMutation = { startLaundryProcessing: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderReadyMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderReadyMutation = { markLaundryOrderReady: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderAwaitingPickupMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderAwaitingPickupMutation = { markLaundryOrderAwaitingPickup: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderAwaitingDeliveryMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderAwaitingDeliveryMutation = { markLaundryOrderAwaitingDelivery: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type CompleteLaundryOrderMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type CompleteLaundryOrderMutation = { completeLaundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type CancelLaundryOrderMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type CancelLaundryOrderMutation = { cancelLaundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type RejectLaundryOrderMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type RejectLaundryOrderMutation = { rejectLaundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderLostMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderLostMutation = { markLaundryOrderLost: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type MarkLaundryOrderDamagedMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type MarkLaundryOrderDamagedMutation = { markLaundryOrderDamaged: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type RefundLaundryOrderMutationVariables = Exact<{
  input: LaundryOrderRefInput;
}>;


export type RefundLaundryOrderMutation = { refundLaundryOrder: { updatedAt: unknown, id: string, status: LaundryOrderStatus, fulfillmentType: LaundryFulfillmentType, intakeMethod: LaundryIntakeMethod, weightGrams: number | null, totalMinorUnits: number | null, createdAt: unknown, lines: { nodes: Array<{ id: string, serviceId: string | null, addOnId: string | null, createdAt: unknown, pricingSnapshot: { rateMinorUnits: number, unit: PricingUnit, quantity: number, amountMinorUnits: number, minimumChargeMinorUnits: number | null, minimumChargeApplied: boolean, pricingRuleId: string | null, description: string } }>, pageInfo: { hasNextPage: boolean | null } }, customer: { id: string, fullName: string } } };

export type LoginMutationVariables = Exact<{
  loginInput: LoginInput;
}>;


export type LoginMutation = { login: { success: boolean, admin: { id: string, role: Role, scope: AdminScope, tenantId: string | null } } };

export type LaundryLogisticsStaffFragment = { id: string, email: string, isActive: boolean };

export type LaundryLogisticsLegFragment = { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> };

export type LaundryLogisticsQueryVariables = Exact<{
  laundryOrderId: string | number;
}>;


export type LaundryLogisticsQuery = { laundryLogistics: Array<{ id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> }> };

export type AssignableLaundryLogisticsStaffQueryVariables = Exact<{ [key: string]: never; }>;


export type AssignableLaundryLogisticsStaffQuery = { assignableLaundryLogisticsStaff: Array<{ id: string, email: string }> };

export type CreateLaundryReturnDeliveryLegMutationVariables = Exact<{
  input: CreateLaundryReturnDeliveryLegInput;
}>;


export type CreateLaundryReturnDeliveryLegMutation = { createLaundryReturnDeliveryLeg: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type ScheduleLaundryLogisticsLegMutationVariables = Exact<{
  input: ScheduleLaundryLogisticsLegInput;
}>;


export type ScheduleLaundryLogisticsLegMutation = { scheduleLaundryLogisticsLeg: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type AssignLaundryLogisticsStaffMutationVariables = Exact<{
  input: AssignLaundryLogisticsStaffInput;
}>;


export type AssignLaundryLogisticsStaffMutation = { assignLaundryLogisticsStaff: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type StartLaundryLogisticsLegMutationVariables = Exact<{
  input: LaundryLogisticsLegRefInput;
}>;


export type StartLaundryLogisticsLegMutation = { startLaundryLogisticsLeg: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type FailLaundryLogisticsLegMutationVariables = Exact<{
  input: LaundryLogisticsReasonInput;
}>;


export type FailLaundryLogisticsLegMutation = { failLaundryLogisticsLeg: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type CompleteLaundryLogisticsLegMutationVariables = Exact<{
  input: LaundryLogisticsLegRefInput;
}>;


export type CompleteLaundryLogisticsLegMutation = { completeLaundryLogisticsLeg: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type CancelLaundryLogisticsLegMutationVariables = Exact<{
  input: LaundryLogisticsReasonInput;
}>;


export type CancelLaundryLogisticsLegMutation = { cancelLaundryLogisticsLeg: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type ChangeLaundryLogisticsFeeMutationVariables = Exact<{
  input: ChangeLaundryLogisticsFeeInput;
}>;


export type ChangeLaundryLogisticsFeeMutation = { changeLaundryLogisticsFee: { id: string, laundryOrderId: string, direction: LaundryLogisticsDirection, sourcePropertyId: string | null, feeMinorUnits: number, scheduledAt: unknown, status: LaundryLogisticsStatus, completedAt: unknown, lastFailureReason: string | null, createdAt: unknown, updatedAt: unknown, address: { addressLabel: string, addressLine1: string, addressLine2: string | null, city: string, region: string, postalCode: string, accessNotes: string | null }, assignedStaff: { id: string, email: string, isActive: boolean } | null, events: Array<{ id: string, sequence: number, type: LaundryLogisticsEventType, status: LaundryLogisticsStatus, scheduledAt: unknown, feeMinorUnits: number, reason: string | null, occurredAt: unknown, assignedStaff: { id: string, email: string, isActive: boolean } | null, actorStaff: { id: string, email: string, isActive: boolean } }> } };

export type LogoutMutationVariables = Exact<{ [key: string]: never; }>;


export type LogoutMutation = { logout: boolean };

export type PromotionRowFragment = { id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown };

export type AppliedPromotionDetailFragment = { id: string, laundryOrderId: string, promotionId: string | null, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, discountBaseMinorUnits: number, discountMinorUnits: number, appliedAt: unknown, removedAt: unknown };

export type PromotionsQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: PromotionFilter | null | undefined;
  sorting?: Array<PromotionSort> | PromotionSort | null | undefined;
}>;


export type PromotionsQuery = { promotions: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown }> } };

export type PromotionQueryVariables = Exact<{
  id: string | number;
}>;


export type PromotionQuery = { promotion: { id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown } | null };

export type CreatePromotionMutationVariables = Exact<{
  input: CreatePromotionInput;
}>;


export type CreatePromotionMutation = { createPromotion: { id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown } };

export type UpdatePromotionMutationVariables = Exact<{
  id: string | number;
  input: UpdatePromotionInput;
}>;


export type UpdatePromotionMutation = { updatePromotion: { id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown } };

export type DeactivatePromotionMutationVariables = Exact<{
  id: string | number;
}>;


export type DeactivatePromotionMutation = { deactivatePromotion: { id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown } };

export type ReactivatePromotionMutationVariables = Exact<{
  id: string | number;
}>;


export type ReactivatePromotionMutation = { reactivatePromotion: { id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown } };

export type SelectablePromotionsForLaundryOrderQueryVariables = Exact<{
  laundryOrderId: string | number;
}>;


export type SelectablePromotionsForLaundryOrderQuery = { selectablePromotionsForLaundryOrder: Array<{ id: string, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, startsAt: unknown, endsAt: unknown, status: PromotionStatus, derivedState: PromotionDerivedState, minOrderAmountMinorUnits: number | null, minWeightGrams: number | null, serviceId: string | null, usageLimit: number | null, perCustomerLimit: number | null, redemptionCount: number, createdAt: unknown, updatedAt: unknown }> | null };

export type LaundryOrderAppliedPromotionQueryVariables = Exact<{
  laundryOrderId: string | number;
}>;


export type LaundryOrderAppliedPromotionQuery = { laundryOrderAppliedPromotion: { id: string, laundryOrderId: string, promotionId: string | null, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, discountBaseMinorUnits: number, discountMinorUnits: number, appliedAt: unknown, removedAt: unknown } | null };

export type ApplyPromotionToLaundryOrderMutationVariables = Exact<{
  input: ApplyPromotionToLaundryOrderInput;
}>;


export type ApplyPromotionToLaundryOrderMutation = { applyPromotionToLaundryOrder: { id: string, laundryOrderId: string, promotionId: string | null, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, discountBaseMinorUnits: number, discountMinorUnits: number, appliedAt: unknown, removedAt: unknown } };

export type RemovePromotionFromLaundryOrderMutationVariables = Exact<{
  laundryOrderId: string | number;
}>;


export type RemovePromotionFromLaundryOrderMutation = { removePromotionFromLaundryOrder: { id: string, laundryOrderId: string, promotionId: string | null, name: string, code: string | null, discountType: PromotionDiscountType, discountValue: number, discountBaseMinorUnits: number, discountMinorUnits: number, appliedAt: unknown, removedAt: unknown } };

export type CustomerPropertiesQueryVariables = Exact<{
  customerId: string | number;
  paging?: OffsetPaging | null | undefined;
  filter?: PropertyFilter | null | undefined;
}>;


export type CustomerPropertiesQuery = { customerProperties: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, label: string, addressLine1: string }> } };

export type CreatePropertyMutationVariables = Exact<{
  customerId: string | number;
  input: CreatePropertyInput;
}>;


export type CreatePropertyMutation = { createProperty: { id: string } };

export type UpdatePropertyMutationVariables = Exact<{
  id: string | number;
  input: UpdatePropertyInput;
}>;


export type UpdatePropertyMutation = { updateProperty: { id: string } };

export type LaundryPeriodFiguresFieldsFragment = { invoiceCount: number, grossMinorUnits: number, feesMinorUnits: number, subtotalMinorUnits: number, discountMinorUnits: number, netMinorUnits: number, receivedMinorUnits: number, refundedMinorUnits: number, keptMinorUnits: number, orderCount: number, weightGrams: number };

export type LaundryPeriodSummaryQueryVariables = Exact<{
  startDate: string;
  endDate: string;
  granularity: LaundryReportGranularity;
}>;


export type LaundryPeriodSummaryQuery = { laundryPeriodSummary: { totals: { invoiceCount: number, grossMinorUnits: number, feesMinorUnits: number, subtotalMinorUnits: number, discountMinorUnits: number, netMinorUnits: number, receivedMinorUnits: number, refundedMinorUnits: number, keptMinorUnits: number, orderCount: number, weightGrams: number }, buckets: Array<{ startDate: string, endDate: string, invoiceCount: number, grossMinorUnits: number, feesMinorUnits: number, subtotalMinorUnits: number, discountMinorUnits: number, netMinorUnits: number, receivedMinorUnits: number, refundedMinorUnits: number, keptMinorUnits: number, orderCount: number, weightGrams: number }> } | null };

export type LaundryPaymentReportQueryVariables = Exact<{
  startDate: string;
  endDate: string;
}>;


export type LaundryPaymentReportQuery = { laundryPaymentReport: { receivedMinorUnits: number, refundedMinorUnits: number, keptMinorUnits: number, methods: Array<{ method: PaymentMethod, receivedMinorUnits: number, refundedMinorUnits: number, keptMinorUnits: number }> } | null };

export type LaundryReceivablesReportQueryVariables = Exact<{
  startDate: string;
  endDate: string;
}>;


export type LaundryReceivablesReportQuery = { laundryReceivablesReport: { outstandingMinorUnits: number, creditMinorUnits: number, statuses: Array<{ paymentStatus: InvoicePaymentStatus, invoiceCount: number, netMinorUnits: number, amountPaidMinorUnits: number }> } | null };

export type LaundryServiceUsageReportQueryVariables = Exact<{
  startDate: string;
  endDate: string;
  paging: OffsetPaging;
}>;


export type LaundryServiceUsageReportQuery = { laundryServiceUsageReport: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ kind: string, itemId: string, name: string, orderCount: number, weightGrams: number, itemCount: number, lineAmountMinorUnits: number }> } | null };

export type LaundryPromotionUsageReportQueryVariables = Exact<{
  startDate: string;
  endDate: string;
  paging: OffsetPaging;
}>;


export type LaundryPromotionUsageReportQuery = { laundryPromotionUsageReport: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ promotionId: string, name: string, code: string | null, invoiceCount: number, customerCount: number, discountMinorUnits: number }> } | null };

export type LaundryCustomerActivityQueryVariables = Exact<{
  startDate: string;
  endDate: string;
}>;


export type LaundryCustomerActivityQuery = { laundryCustomerActivity: { customersWithOrdersCount: number, customersWhoPaidCount: number, createdOrderCount: number } | null };

export type LaundryCustomerRankingQueryVariables = Exact<{
  startDate: string;
  endDate: string;
  order: LaundryCustomerRankingOrder;
  paging: OffsetPaging;
}>;


export type LaundryCustomerRankingQuery = { laundryCustomerRanking: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ customerId: string, customerName: string, receivedMinorUnits: number, refundedMinorUnits: number, keptMinorUnits: number, orderCount: number }> } | null };

export type LaundryDeliveryReportQueryVariables = Exact<{
  startDate: string;
  endDate: string;
}>;


export type LaundryDeliveryReportQuery = { laundryDeliveryReport: { directions: Array<{ direction: LaundryLogisticsDirection, requestedCount: number, completedCount: number, failedCount: number, cancelledCount: number, feesBilledMinorUnits: number }> } | null };

export type ServicesQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: ServiceFilter | null | undefined;
  sorting?: Array<ServiceSort> | ServiceSort | null | undefined;
}>;


export type ServicesQuery = { services: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, name: string, durationMinutes: number, active: boolean, activePricing: { priceMinorUnits: number } | null }> } };

export type ServiceQueryVariables = Exact<{
  id: string | number;
}>;


export type ServiceQuery = { service: { id: string, name: string, description: string | null, durationMinutes: number, active: boolean, activePricing: { id: string, priceMinorUnits: number } | null } | null };

export type CreateServiceMutationVariables = Exact<{
  input: CreateServiceInput;
}>;


export type CreateServiceMutation = { createService: { id: string } };

export type UpdateServiceMutationVariables = Exact<{
  id: string | number;
  input: UpdateServiceInput;
}>;


export type UpdateServiceMutation = { updateService: { id: string } };

export type CreatePricingRuleMutationVariables = Exact<{
  input: CreatePricingRuleInput;
}>;


export type CreatePricingRuleMutation = { createPricingRule: { id: string, priceMinorUnits: number } };

export type TeamsQueryVariables = Exact<{
  paging?: OffsetPaging | null | undefined;
  filter?: TeamFilter | null | undefined;
  sorting?: Array<TeamSort> | TeamSort | null | undefined;
}>;


export type TeamsQuery = { teams: { totalCount: number, pageInfo: { hasNextPage: boolean | null, hasPreviousPage: boolean | null }, nodes: Array<{ id: string, name: string, cleaners: { nodes: Array<{ id: string }>, pageInfo: { hasNextPage: boolean | null } } }> } };

export type TeamQueryVariables = Exact<{
  id: string | number;
}>;


export type TeamQuery = { team: { id: string, name: string, cleaners: { nodes: Array<{ id: string, fullName: string, phone: string, email: string }>, pageInfo: { hasNextPage: boolean | null } } } | null };

export type CreateTeamMutationVariables = Exact<{
  input: CreateTeamInput;
}>;


export type CreateTeamMutation = { createTeam: { id: string } };

export const InvoiceRowFragmentDoc = gql`
    fragment InvoiceRow on Invoice {
  id
  invoiceNumber
  totalMinorUnits
  amountDueMinorUnits
  paymentStatus
  issueDate
  customer {
    id
    fullName
  }
}
    `;
export const InvoiceDetailFragmentDoc = gql`
    fragment InvoiceDetail on Invoice {
  ...InvoiceRow
  laundryOrderId
  customerId
  subtotalMinorUnits
  discountMinorUnits
  discountDescription
  appliedPromotionId
  amountPaidMinorUnits
  paymentTerms
  dueDate
  createdAt
  voidedAt
  voidedByStaffId
  voidReason
  replacesInvoiceId
  laundryOrder {
    id
  }
  lines {
    nodes {
      id
      kind
      description
      unit
      quantity
      rateMinorUnits
      amountMinorUnits
    }
    pageInfo {
      hasNextPage
    }
  }
}
    ${InvoiceRowFragmentDoc}`;
export const PaymentRowFragmentDoc = gql`
    fragment PaymentRow on Payment {
  id
  invoiceId
  type
  method
  amountMinorUnits
  reference
  status
  paidAt
  refundedPaymentId
  recordedByStaffId
  createdAt
  refundableMinorUnits
}
    `;
export const JobFieldsFragmentDoc = gql`
    fragment JobFields on CleaningJob {
  id
  scheduledAt
  status
  createdAt
  updatedAt
  booking {
    id
    scheduledAt
    status
    customer {
      id
      fullName
    }
    property {
      id
      addressLine1
    }
    service {
      id
      name
    }
    team {
      id
      name
    }
  }
  team {
    id
    name
  }
  checklist {
    id
    items(paging: { limit: 20 }) {
      nodes {
        id
        label
        position
        completed
        completedAt
      }
      pageInfo {
        hasNextPage
      }
    }
  }
}
    `;
export const LaundryOrderRowFragmentDoc = gql`
    fragment LaundryOrderRow on LaundryOrder {
  id
  status
  fulfillmentType
  intakeMethod
  weightGrams
  totalMinorUnits
  createdAt
  customer {
    id
    fullName
  }
}
    `;
export const LaundryOrderDetailFragmentDoc = gql`
    fragment LaundryOrderDetail on LaundryOrder {
  ...LaundryOrderRow
  updatedAt
  lines(paging: { limit: 100 }) {
    nodes {
      id
      serviceId
      addOnId
      createdAt
      pricingSnapshot {
        rateMinorUnits
        unit
        quantity
        amountMinorUnits
        minimumChargeMinorUnits
        minimumChargeApplied
        pricingRuleId
        description
      }
    }
    pageInfo {
      hasNextPage
    }
  }
}
    ${LaundryOrderRowFragmentDoc}`;
export const LaundryLogisticsStaffFragmentDoc = gql`
    fragment LaundryLogisticsStaff on LaundryLogisticsStaff {
  id
  email
  isActive
}
    `;
export const LaundryLogisticsLegFragmentDoc = gql`
    fragment LaundryLogisticsLeg on LaundryLogistics {
  id
  laundryOrderId
  direction
  address {
    addressLabel
    addressLine1
    addressLine2
    city
    region
    postalCode
    accessNotes
  }
  sourcePropertyId
  feeMinorUnits
  scheduledAt
  assignedStaff {
    ...LaundryLogisticsStaff
  }
  status
  completedAt
  lastFailureReason
  createdAt
  updatedAt
  events {
    id
    sequence
    type
    status
    scheduledAt
    assignedStaff {
      ...LaundryLogisticsStaff
    }
    feeMinorUnits
    reason
    actorStaff {
      id
      email
      isActive
    }
    occurredAt
  }
}
    ${LaundryLogisticsStaffFragmentDoc}`;
export const PromotionRowFragmentDoc = gql`
    fragment PromotionRow on Promotion {
  id
  name
  code
  discountType
  discountValue
  startsAt
  endsAt
  status
  derivedState
  minOrderAmountMinorUnits
  minWeightGrams
  serviceId
  usageLimit
  perCustomerLimit
  redemptionCount
  createdAt
  updatedAt
}
    `;
export const AppliedPromotionDetailFragmentDoc = gql`
    fragment AppliedPromotionDetail on AppliedPromotion {
  id
  laundryOrderId
  promotionId
  name
  code
  discountType
  discountValue
  discountBaseMinorUnits
  discountMinorUnits
  appliedAt
  removedAt
}
    `;
export const LaundryPeriodFiguresFieldsFragmentDoc = gql`
    fragment LaundryPeriodFiguresFields on LaundryPeriodFigures {
  invoiceCount
  grossMinorUnits
  feesMinorUnits
  subtotalMinorUnits
  discountMinorUnits
  netMinorUnits
  receivedMinorUnits
  refundedMinorUnits
  keptMinorUnits
  orderCount
  weightGrams
}
    `;
export const AddOnsDocument = gql`
    query AddOns($paging: OffsetPaging, $filter: AddOnFilter, $sorting: [AddOnSort!]) {
  addOns(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      name
      description
      priceMinorUnits
      active
    }
  }
}
    `;

/**
 * __useAddOnsQuery__
 *
 * To run a query within a React component, call `useAddOnsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAddOnsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAddOnsQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useAddOnsQuery(baseOptions?: Apollo.QueryHookOptions<AddOnsQuery, AddOnsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AddOnsQuery, AddOnsQueryVariables>(AddOnsDocument, options);
      }
export function useAddOnsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AddOnsQuery, AddOnsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AddOnsQuery, AddOnsQueryVariables>(AddOnsDocument, options);
        }
// @ts-ignore
export function useAddOnsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AddOnsQuery, AddOnsQueryVariables>): Apollo.UseSuspenseQueryResult<AddOnsQuery, AddOnsQueryVariables>;
export function useAddOnsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AddOnsQuery, AddOnsQueryVariables>): Apollo.UseSuspenseQueryResult<AddOnsQuery | undefined, AddOnsQueryVariables>;
export function useAddOnsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AddOnsQuery, AddOnsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AddOnsQuery, AddOnsQueryVariables>(AddOnsDocument, options);
        }
export type AddOnsQueryHookResult = ReturnType<typeof useAddOnsQuery>;
export type AddOnsLazyQueryHookResult = ReturnType<typeof useAddOnsLazyQuery>;
export type AddOnsSuspenseQueryHookResult = ReturnType<typeof useAddOnsSuspenseQuery>;
export type AddOnsQueryResult = Apollo.QueryResult<AddOnsQuery, AddOnsQueryVariables>;
export const CreateAddOnDocument = gql`
    mutation CreateAddOn($input: CreateAddOnInput!) {
  createAddOn(input: $input) {
    id
  }
}
    `;
export type CreateAddOnMutationFn = Apollo.MutationFunction<CreateAddOnMutation, CreateAddOnMutationVariables>;

/**
 * __useCreateAddOnMutation__
 *
 * To run a mutation, you first call `useCreateAddOnMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateAddOnMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createAddOnMutation, { data, loading, error }] = useCreateAddOnMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateAddOnMutation(baseOptions?: Apollo.MutationHookOptions<CreateAddOnMutation, CreateAddOnMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateAddOnMutation, CreateAddOnMutationVariables>(CreateAddOnDocument, options);
      }
export type CreateAddOnMutationHookResult = ReturnType<typeof useCreateAddOnMutation>;
export type CreateAddOnMutationResult = Apollo.MutationResult<CreateAddOnMutation>;
export type CreateAddOnMutationOptions = Apollo.BaseMutationOptions<CreateAddOnMutation, CreateAddOnMutationVariables>;
export const UpdateAddOnDocument = gql`
    mutation UpdateAddOn($id: ID!, $input: UpdateAddOnInput!) {
  updateAddOn(id: $id, input: $input) {
    id
  }
}
    `;
export type UpdateAddOnMutationFn = Apollo.MutationFunction<UpdateAddOnMutation, UpdateAddOnMutationVariables>;

/**
 * __useUpdateAddOnMutation__
 *
 * To run a mutation, you first call `useUpdateAddOnMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateAddOnMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateAddOnMutation, { data, loading, error }] = useUpdateAddOnMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateAddOnMutation(baseOptions?: Apollo.MutationHookOptions<UpdateAddOnMutation, UpdateAddOnMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateAddOnMutation, UpdateAddOnMutationVariables>(UpdateAddOnDocument, options);
      }
export type UpdateAddOnMutationHookResult = ReturnType<typeof useUpdateAddOnMutation>;
export type UpdateAddOnMutationResult = Apollo.MutationResult<UpdateAddOnMutation>;
export type UpdateAddOnMutationOptions = Apollo.BaseMutationOptions<UpdateAddOnMutation, UpdateAddOnMutationVariables>;
export const AdminsDocument = gql`
    query Admins {
  admins {
    id
    email
    role
    isActive
    scope
    tenantId
  }
}
    `;

/**
 * __useAdminsQuery__
 *
 * To run a query within a React component, call `useAdminsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAdminsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAdminsQuery({
 *   variables: {
 *   },
 * });
 */
export function useAdminsQuery(baseOptions?: Apollo.QueryHookOptions<AdminsQuery, AdminsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AdminsQuery, AdminsQueryVariables>(AdminsDocument, options);
      }
export function useAdminsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AdminsQuery, AdminsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AdminsQuery, AdminsQueryVariables>(AdminsDocument, options);
        }
// @ts-ignore
export function useAdminsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AdminsQuery, AdminsQueryVariables>): Apollo.UseSuspenseQueryResult<AdminsQuery, AdminsQueryVariables>;
export function useAdminsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AdminsQuery, AdminsQueryVariables>): Apollo.UseSuspenseQueryResult<AdminsQuery | undefined, AdminsQueryVariables>;
export function useAdminsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AdminsQuery, AdminsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AdminsQuery, AdminsQueryVariables>(AdminsDocument, options);
        }
export type AdminsQueryHookResult = ReturnType<typeof useAdminsQuery>;
export type AdminsLazyQueryHookResult = ReturnType<typeof useAdminsLazyQuery>;
export type AdminsSuspenseQueryHookResult = ReturnType<typeof useAdminsSuspenseQuery>;
export type AdminsQueryResult = Apollo.QueryResult<AdminsQuery, AdminsQueryVariables>;
export const InvoicesDocument = gql`
    query Invoices($paging: OffsetPaging, $sorting: [InvoiceSort!]) {
  invoices(paging: $paging, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      ...InvoiceRow
    }
  }
}
    ${InvoiceRowFragmentDoc}`;

/**
 * __useInvoicesQuery__
 *
 * To run a query within a React component, call `useInvoicesQuery` and pass it any options that fit your needs.
 * When your component renders, `useInvoicesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInvoicesQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useInvoicesQuery(baseOptions?: Apollo.QueryHookOptions<InvoicesQuery, InvoicesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<InvoicesQuery, InvoicesQueryVariables>(InvoicesDocument, options);
      }
export function useInvoicesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<InvoicesQuery, InvoicesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<InvoicesQuery, InvoicesQueryVariables>(InvoicesDocument, options);
        }
// @ts-ignore
export function useInvoicesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<InvoicesQuery, InvoicesQueryVariables>): Apollo.UseSuspenseQueryResult<InvoicesQuery, InvoicesQueryVariables>;
export function useInvoicesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoicesQuery, InvoicesQueryVariables>): Apollo.UseSuspenseQueryResult<InvoicesQuery | undefined, InvoicesQueryVariables>;
export function useInvoicesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoicesQuery, InvoicesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<InvoicesQuery, InvoicesQueryVariables>(InvoicesDocument, options);
        }
export type InvoicesQueryHookResult = ReturnType<typeof useInvoicesQuery>;
export type InvoicesLazyQueryHookResult = ReturnType<typeof useInvoicesLazyQuery>;
export type InvoicesSuspenseQueryHookResult = ReturnType<typeof useInvoicesSuspenseQuery>;
export type InvoicesQueryResult = Apollo.QueryResult<InvoicesQuery, InvoicesQueryVariables>;
export const InvoiceDocument = gql`
    query Invoice($id: ID!) {
  invoice(id: $id) {
    ...InvoiceDetail
  }
}
    ${InvoiceDetailFragmentDoc}`;

/**
 * __useInvoiceQuery__
 *
 * To run a query within a React component, call `useInvoiceQuery` and pass it any options that fit your needs.
 * When your component renders, `useInvoiceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInvoiceQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useInvoiceQuery(baseOptions: Apollo.QueryHookOptions<InvoiceQuery, InvoiceQueryVariables> & ({ variables: InvoiceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<InvoiceQuery, InvoiceQueryVariables>(InvoiceDocument, options);
      }
export function useInvoiceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<InvoiceQuery, InvoiceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<InvoiceQuery, InvoiceQueryVariables>(InvoiceDocument, options);
        }
// @ts-ignore
export function useInvoiceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<InvoiceQuery, InvoiceQueryVariables>): Apollo.UseSuspenseQueryResult<InvoiceQuery, InvoiceQueryVariables>;
export function useInvoiceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoiceQuery, InvoiceQueryVariables>): Apollo.UseSuspenseQueryResult<InvoiceQuery | undefined, InvoiceQueryVariables>;
export function useInvoiceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoiceQuery, InvoiceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<InvoiceQuery, InvoiceQueryVariables>(InvoiceDocument, options);
        }
export type InvoiceQueryHookResult = ReturnType<typeof useInvoiceQuery>;
export type InvoiceLazyQueryHookResult = ReturnType<typeof useInvoiceLazyQuery>;
export type InvoiceSuspenseQueryHookResult = ReturnType<typeof useInvoiceSuspenseQuery>;
export type InvoiceQueryResult = Apollo.QueryResult<InvoiceQuery, InvoiceQueryVariables>;
export const InvoiceForOrderDocument = gql`
    query InvoiceForOrder($laundryOrderId: ID!) {
  invoices(
    filter: { laundryOrderId: { eq: $laundryOrderId } }
    paging: { limit: 100 }
    sorting: [{ field: issueDate, direction: DESC }, { field: createdAt, direction: DESC }]
  ) {
    nodes {
      id
      invoiceNumber
      totalMinorUnits
      amountPaidMinorUnits
      amountDueMinorUnits
      paymentStatus
      paymentTerms
      issueDate
      voidedAt
      voidedByStaffId
      voidReason
      replacesInvoiceId
      discountMinorUnits
      discountDescription
    }
    pageInfo {
      hasNextPage
    }
  }
}
    `;

/**
 * __useInvoiceForOrderQuery__
 *
 * To run a query within a React component, call `useInvoiceForOrderQuery` and pass it any options that fit your needs.
 * When your component renders, `useInvoiceForOrderQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInvoiceForOrderQuery({
 *   variables: {
 *      laundryOrderId: // value for 'laundryOrderId'
 *   },
 * });
 */
export function useInvoiceForOrderQuery(baseOptions: Apollo.QueryHookOptions<InvoiceForOrderQuery, InvoiceForOrderQueryVariables> & ({ variables: InvoiceForOrderQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>(InvoiceForOrderDocument, options);
      }
export function useInvoiceForOrderLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>(InvoiceForOrderDocument, options);
        }
// @ts-ignore
export function useInvoiceForOrderSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>): Apollo.UseSuspenseQueryResult<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>;
export function useInvoiceForOrderSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>): Apollo.UseSuspenseQueryResult<InvoiceForOrderQuery | undefined, InvoiceForOrderQueryVariables>;
export function useInvoiceForOrderSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>(InvoiceForOrderDocument, options);
        }
export type InvoiceForOrderQueryHookResult = ReturnType<typeof useInvoiceForOrderQuery>;
export type InvoiceForOrderLazyQueryHookResult = ReturnType<typeof useInvoiceForOrderLazyQuery>;
export type InvoiceForOrderSuspenseQueryHookResult = ReturnType<typeof useInvoiceForOrderSuspenseQuery>;
export type InvoiceForOrderQueryResult = Apollo.QueryResult<InvoiceForOrderQuery, InvoiceForOrderQueryVariables>;
export const ActiveInvoicesForOrdersDocument = gql`
    query ActiveInvoicesForOrders($laundryOrderIds: [ID!]!) {
  invoices(
    filter: { laundryOrderId: { in: $laundryOrderIds }, paymentStatus: { neq: VOID } }
    paging: { limit: 100 }
  ) {
    nodes {
      id
      laundryOrderId
      amountDueMinorUnits
      paymentStatus
      totalMinorUnits
    }
  }
}
    `;

/**
 * __useActiveInvoicesForOrdersQuery__
 *
 * To run a query within a React component, call `useActiveInvoicesForOrdersQuery` and pass it any options that fit your needs.
 * When your component renders, `useActiveInvoicesForOrdersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useActiveInvoicesForOrdersQuery({
 *   variables: {
 *      laundryOrderIds: // value for 'laundryOrderIds'
 *   },
 * });
 */
export function useActiveInvoicesForOrdersQuery(baseOptions: Apollo.QueryHookOptions<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables> & ({ variables: ActiveInvoicesForOrdersQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>(ActiveInvoicesForOrdersDocument, options);
      }
export function useActiveInvoicesForOrdersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>(ActiveInvoicesForOrdersDocument, options);
        }
// @ts-ignore
export function useActiveInvoicesForOrdersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>): Apollo.UseSuspenseQueryResult<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>;
export function useActiveInvoicesForOrdersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>): Apollo.UseSuspenseQueryResult<ActiveInvoicesForOrdersQuery | undefined, ActiveInvoicesForOrdersQueryVariables>;
export function useActiveInvoicesForOrdersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>(ActiveInvoicesForOrdersDocument, options);
        }
export type ActiveInvoicesForOrdersQueryHookResult = ReturnType<typeof useActiveInvoicesForOrdersQuery>;
export type ActiveInvoicesForOrdersLazyQueryHookResult = ReturnType<typeof useActiveInvoicesForOrdersLazyQuery>;
export type ActiveInvoicesForOrdersSuspenseQueryHookResult = ReturnType<typeof useActiveInvoicesForOrdersSuspenseQuery>;
export type ActiveInvoicesForOrdersQueryResult = Apollo.QueryResult<ActiveInvoicesForOrdersQuery, ActiveInvoicesForOrdersQueryVariables>;
export const GenerateInvoiceFromOrderDocument = gql`
    mutation GenerateInvoiceFromOrder($input: GenerateInvoiceFromOrderInput!) {
  generateInvoiceFromOrder(input: $input) {
    id
    invoiceNumber
    totalMinorUnits
    paymentStatus
  }
}
    `;
export type GenerateInvoiceFromOrderMutationFn = Apollo.MutationFunction<GenerateInvoiceFromOrderMutation, GenerateInvoiceFromOrderMutationVariables>;

/**
 * __useGenerateInvoiceFromOrderMutation__
 *
 * To run a mutation, you first call `useGenerateInvoiceFromOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useGenerateInvoiceFromOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [generateInvoiceFromOrderMutation, { data, loading, error }] = useGenerateInvoiceFromOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useGenerateInvoiceFromOrderMutation(baseOptions?: Apollo.MutationHookOptions<GenerateInvoiceFromOrderMutation, GenerateInvoiceFromOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<GenerateInvoiceFromOrderMutation, GenerateInvoiceFromOrderMutationVariables>(GenerateInvoiceFromOrderDocument, options);
      }
export type GenerateInvoiceFromOrderMutationHookResult = ReturnType<typeof useGenerateInvoiceFromOrderMutation>;
export type GenerateInvoiceFromOrderMutationResult = Apollo.MutationResult<GenerateInvoiceFromOrderMutation>;
export type GenerateInvoiceFromOrderMutationOptions = Apollo.BaseMutationOptions<GenerateInvoiceFromOrderMutation, GenerateInvoiceFromOrderMutationVariables>;
export const VoidInvoiceDocument = gql`
    mutation VoidInvoice($input: VoidInvoiceInput!) {
  voidInvoice(input: $input) {
    ...InvoiceDetail
  }
}
    ${InvoiceDetailFragmentDoc}`;
export type VoidInvoiceMutationFn = Apollo.MutationFunction<VoidInvoiceMutation, VoidInvoiceMutationVariables>;

/**
 * __useVoidInvoiceMutation__
 *
 * To run a mutation, you first call `useVoidInvoiceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useVoidInvoiceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [voidInvoiceMutation, { data, loading, error }] = useVoidInvoiceMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useVoidInvoiceMutation(baseOptions?: Apollo.MutationHookOptions<VoidInvoiceMutation, VoidInvoiceMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<VoidInvoiceMutation, VoidInvoiceMutationVariables>(VoidInvoiceDocument, options);
      }
export type VoidInvoiceMutationHookResult = ReturnType<typeof useVoidInvoiceMutation>;
export type VoidInvoiceMutationResult = Apollo.MutationResult<VoidInvoiceMutation>;
export type VoidInvoiceMutationOptions = Apollo.BaseMutationOptions<VoidInvoiceMutation, VoidInvoiceMutationVariables>;
export const InvoicePaymentsDocument = gql`
    query InvoicePayments($id: ID!, $offset: Int!) {
  invoice(id: $id) {
    id
    totalMinorUnits
    amountPaidMinorUnits
    amountDueMinorUnits
    paymentStatus
    payments(paging: { limit: 100, offset: $offset }) {
      nodes {
        ...PaymentRow
      }
      pageInfo {
        hasNextPage
      }
    }
  }
}
    ${PaymentRowFragmentDoc}`;

/**
 * __useInvoicePaymentsQuery__
 *
 * To run a query within a React component, call `useInvoicePaymentsQuery` and pass it any options that fit your needs.
 * When your component renders, `useInvoicePaymentsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useInvoicePaymentsQuery({
 *   variables: {
 *      id: // value for 'id'
 *      offset: // value for 'offset'
 *   },
 * });
 */
export function useInvoicePaymentsQuery(baseOptions: Apollo.QueryHookOptions<InvoicePaymentsQuery, InvoicePaymentsQueryVariables> & ({ variables: InvoicePaymentsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>(InvoicePaymentsDocument, options);
      }
export function useInvoicePaymentsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>(InvoicePaymentsDocument, options);
        }
// @ts-ignore
export function useInvoicePaymentsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>): Apollo.UseSuspenseQueryResult<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>;
export function useInvoicePaymentsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>): Apollo.UseSuspenseQueryResult<InvoicePaymentsQuery | undefined, InvoicePaymentsQueryVariables>;
export function useInvoicePaymentsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>(InvoicePaymentsDocument, options);
        }
export type InvoicePaymentsQueryHookResult = ReturnType<typeof useInvoicePaymentsQuery>;
export type InvoicePaymentsLazyQueryHookResult = ReturnType<typeof useInvoicePaymentsLazyQuery>;
export type InvoicePaymentsSuspenseQueryHookResult = ReturnType<typeof useInvoicePaymentsSuspenseQuery>;
export type InvoicePaymentsQueryResult = Apollo.QueryResult<InvoicePaymentsQuery, InvoicePaymentsQueryVariables>;
export const RecordInvoicePaymentDocument = gql`
    mutation RecordInvoicePayment($input: RecordInvoicePaymentInput!) {
  recordInvoicePayment(input: $input) {
    ...PaymentRow
    invoice {
      id
      amountPaidMinorUnits
      amountDueMinorUnits
      paymentStatus
    }
  }
}
    ${PaymentRowFragmentDoc}`;
export type RecordInvoicePaymentMutationFn = Apollo.MutationFunction<RecordInvoicePaymentMutation, RecordInvoicePaymentMutationVariables>;

/**
 * __useRecordInvoicePaymentMutation__
 *
 * To run a mutation, you first call `useRecordInvoicePaymentMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRecordInvoicePaymentMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [recordInvoicePaymentMutation, { data, loading, error }] = useRecordInvoicePaymentMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useRecordInvoicePaymentMutation(baseOptions?: Apollo.MutationHookOptions<RecordInvoicePaymentMutation, RecordInvoicePaymentMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RecordInvoicePaymentMutation, RecordInvoicePaymentMutationVariables>(RecordInvoicePaymentDocument, options);
      }
export type RecordInvoicePaymentMutationHookResult = ReturnType<typeof useRecordInvoicePaymentMutation>;
export type RecordInvoicePaymentMutationResult = Apollo.MutationResult<RecordInvoicePaymentMutation>;
export type RecordInvoicePaymentMutationOptions = Apollo.BaseMutationOptions<RecordInvoicePaymentMutation, RecordInvoicePaymentMutationVariables>;
export const RefundInvoicePaymentDocument = gql`
    mutation RefundInvoicePayment($input: RefundInvoicePaymentInput!) {
  refundInvoicePayment(input: $input) {
    ...PaymentRow
    invoice {
      id
      amountPaidMinorUnits
      amountDueMinorUnits
      paymentStatus
    }
  }
}
    ${PaymentRowFragmentDoc}`;
export type RefundInvoicePaymentMutationFn = Apollo.MutationFunction<RefundInvoicePaymentMutation, RefundInvoicePaymentMutationVariables>;

/**
 * __useRefundInvoicePaymentMutation__
 *
 * To run a mutation, you first call `useRefundInvoicePaymentMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRefundInvoicePaymentMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [refundInvoicePaymentMutation, { data, loading, error }] = useRefundInvoicePaymentMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useRefundInvoicePaymentMutation(baseOptions?: Apollo.MutationHookOptions<RefundInvoicePaymentMutation, RefundInvoicePaymentMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RefundInvoicePaymentMutation, RefundInvoicePaymentMutationVariables>(RefundInvoicePaymentDocument, options);
      }
export type RefundInvoicePaymentMutationHookResult = ReturnType<typeof useRefundInvoicePaymentMutation>;
export type RefundInvoicePaymentMutationResult = Apollo.MutationResult<RefundInvoicePaymentMutation>;
export type RefundInvoicePaymentMutationOptions = Apollo.BaseMutationOptions<RefundInvoicePaymentMutation, RefundInvoicePaymentMutationVariables>;
export const BookingsDocument = gql`
    query Bookings($paging: OffsetPaging, $filter: BookingFilter, $sorting: [BookingSort!]) {
  bookings(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      scheduledAt
      status
      pricingSnapshot {
        priceMinorUnits
      }
      customer {
        id
        fullName
      }
      property {
        id
        addressLine1
      }
      service {
        id
        name
      }
      team {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useBookingsQuery__
 *
 * To run a query within a React component, call `useBookingsQuery` and pass it any options that fit your needs.
 * When your component renders, `useBookingsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useBookingsQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useBookingsQuery(baseOptions?: Apollo.QueryHookOptions<BookingsQuery, BookingsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<BookingsQuery, BookingsQueryVariables>(BookingsDocument, options);
      }
export function useBookingsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<BookingsQuery, BookingsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<BookingsQuery, BookingsQueryVariables>(BookingsDocument, options);
        }
// @ts-ignore
export function useBookingsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<BookingsQuery, BookingsQueryVariables>): Apollo.UseSuspenseQueryResult<BookingsQuery, BookingsQueryVariables>;
export function useBookingsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BookingsQuery, BookingsQueryVariables>): Apollo.UseSuspenseQueryResult<BookingsQuery | undefined, BookingsQueryVariables>;
export function useBookingsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BookingsQuery, BookingsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<BookingsQuery, BookingsQueryVariables>(BookingsDocument, options);
        }
export type BookingsQueryHookResult = ReturnType<typeof useBookingsQuery>;
export type BookingsLazyQueryHookResult = ReturnType<typeof useBookingsLazyQuery>;
export type BookingsSuspenseQueryHookResult = ReturnType<typeof useBookingsSuspenseQuery>;
export type BookingsQueryResult = Apollo.QueryResult<BookingsQuery, BookingsQueryVariables>;
export const BookingDocument = gql`
    query Booking($id: ID!) {
  booking(id: $id) {
    id
    scheduledAt
    status
    pricingSnapshot {
      priceMinorUnits
    }
    customer {
      id
      fullName
    }
    property {
      id
      addressLine1
    }
    service {
      id
      name
    }
    team {
      id
      name
    }
  }
}
    `;

/**
 * __useBookingQuery__
 *
 * To run a query within a React component, call `useBookingQuery` and pass it any options that fit your needs.
 * When your component renders, `useBookingQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useBookingQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useBookingQuery(baseOptions: Apollo.QueryHookOptions<BookingQuery, BookingQueryVariables> & ({ variables: BookingQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<BookingQuery, BookingQueryVariables>(BookingDocument, options);
      }
export function useBookingLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<BookingQuery, BookingQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<BookingQuery, BookingQueryVariables>(BookingDocument, options);
        }
// @ts-ignore
export function useBookingSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<BookingQuery, BookingQueryVariables>): Apollo.UseSuspenseQueryResult<BookingQuery, BookingQueryVariables>;
export function useBookingSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BookingQuery, BookingQueryVariables>): Apollo.UseSuspenseQueryResult<BookingQuery | undefined, BookingQueryVariables>;
export function useBookingSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BookingQuery, BookingQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<BookingQuery, BookingQueryVariables>(BookingDocument, options);
        }
export type BookingQueryHookResult = ReturnType<typeof useBookingQuery>;
export type BookingLazyQueryHookResult = ReturnType<typeof useBookingLazyQuery>;
export type BookingSuspenseQueryHookResult = ReturnType<typeof useBookingSuspenseQuery>;
export type BookingQueryResult = Apollo.QueryResult<BookingQuery, BookingQueryVariables>;
export const CreateBookingDocument = gql`
    mutation CreateBooking($createBookingInput: CreateBookingInput!) {
  createBooking(createBookingInput: $createBookingInput) {
    id
  }
}
    `;
export type CreateBookingMutationFn = Apollo.MutationFunction<CreateBookingMutation, CreateBookingMutationVariables>;

/**
 * __useCreateBookingMutation__
 *
 * To run a mutation, you first call `useCreateBookingMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateBookingMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createBookingMutation, { data, loading, error }] = useCreateBookingMutation({
 *   variables: {
 *      createBookingInput: // value for 'createBookingInput'
 *   },
 * });
 */
export function useCreateBookingMutation(baseOptions?: Apollo.MutationHookOptions<CreateBookingMutation, CreateBookingMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateBookingMutation, CreateBookingMutationVariables>(CreateBookingDocument, options);
      }
export type CreateBookingMutationHookResult = ReturnType<typeof useCreateBookingMutation>;
export type CreateBookingMutationResult = Apollo.MutationResult<CreateBookingMutation>;
export type CreateBookingMutationOptions = Apollo.BaseMutationOptions<CreateBookingMutation, CreateBookingMutationVariables>;
export const UpdateBookingDocument = gql`
    mutation UpdateBooking($updateBookingInput: UpdateBookingInput!) {
  updateBooking(updateBookingInput: $updateBookingInput) {
    id
  }
}
    `;
export type UpdateBookingMutationFn = Apollo.MutationFunction<UpdateBookingMutation, UpdateBookingMutationVariables>;

/**
 * __useUpdateBookingMutation__
 *
 * To run a mutation, you first call `useUpdateBookingMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateBookingMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateBookingMutation, { data, loading, error }] = useUpdateBookingMutation({
 *   variables: {
 *      updateBookingInput: // value for 'updateBookingInput'
 *   },
 * });
 */
export function useUpdateBookingMutation(baseOptions?: Apollo.MutationHookOptions<UpdateBookingMutation, UpdateBookingMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateBookingMutation, UpdateBookingMutationVariables>(UpdateBookingDocument, options);
      }
export type UpdateBookingMutationHookResult = ReturnType<typeof useUpdateBookingMutation>;
export type UpdateBookingMutationResult = Apollo.MutationResult<UpdateBookingMutation>;
export type UpdateBookingMutationOptions = Apollo.BaseMutationOptions<UpdateBookingMutation, UpdateBookingMutationVariables>;
export const RemoveBookingDocument = gql`
    mutation RemoveBooking($id: ID!) {
  removeBooking(id: $id) {
    id
  }
}
    `;
export type RemoveBookingMutationFn = Apollo.MutationFunction<RemoveBookingMutation, RemoveBookingMutationVariables>;

/**
 * __useRemoveBookingMutation__
 *
 * To run a mutation, you first call `useRemoveBookingMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRemoveBookingMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [removeBookingMutation, { data, loading, error }] = useRemoveBookingMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRemoveBookingMutation(baseOptions?: Apollo.MutationHookOptions<RemoveBookingMutation, RemoveBookingMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RemoveBookingMutation, RemoveBookingMutationVariables>(RemoveBookingDocument, options);
      }
export type RemoveBookingMutationHookResult = ReturnType<typeof useRemoveBookingMutation>;
export type RemoveBookingMutationResult = Apollo.MutationResult<RemoveBookingMutation>;
export type RemoveBookingMutationOptions = Apollo.BaseMutationOptions<RemoveBookingMutation, RemoveBookingMutationVariables>;
export const CleanersDocument = gql`
    query Cleaners($paging: OffsetPaging, $filter: CleanerFilter, $sorting: [CleanerSort!]) {
  cleaners(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      fullName
      phone
      email
      team {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useCleanersQuery__
 *
 * To run a query within a React component, call `useCleanersQuery` and pass it any options that fit your needs.
 * When your component renders, `useCleanersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCleanersQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useCleanersQuery(baseOptions?: Apollo.QueryHookOptions<CleanersQuery, CleanersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CleanersQuery, CleanersQueryVariables>(CleanersDocument, options);
      }
export function useCleanersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CleanersQuery, CleanersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CleanersQuery, CleanersQueryVariables>(CleanersDocument, options);
        }
// @ts-ignore
export function useCleanersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CleanersQuery, CleanersQueryVariables>): Apollo.UseSuspenseQueryResult<CleanersQuery, CleanersQueryVariables>;
export function useCleanersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CleanersQuery, CleanersQueryVariables>): Apollo.UseSuspenseQueryResult<CleanersQuery | undefined, CleanersQueryVariables>;
export function useCleanersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CleanersQuery, CleanersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CleanersQuery, CleanersQueryVariables>(CleanersDocument, options);
        }
export type CleanersQueryHookResult = ReturnType<typeof useCleanersQuery>;
export type CleanersLazyQueryHookResult = ReturnType<typeof useCleanersLazyQuery>;
export type CleanersSuspenseQueryHookResult = ReturnType<typeof useCleanersSuspenseQuery>;
export type CleanersQueryResult = Apollo.QueryResult<CleanersQuery, CleanersQueryVariables>;
export const CleanerDocument = gql`
    query Cleaner($id: ID!) {
  cleaner(id: $id) {
    id
    fullName
    phone
    email
    notes
    team {
      id
      name
    }
  }
}
    `;

/**
 * __useCleanerQuery__
 *
 * To run a query within a React component, call `useCleanerQuery` and pass it any options that fit your needs.
 * When your component renders, `useCleanerQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCleanerQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCleanerQuery(baseOptions: Apollo.QueryHookOptions<CleanerQuery, CleanerQueryVariables> & ({ variables: CleanerQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CleanerQuery, CleanerQueryVariables>(CleanerDocument, options);
      }
export function useCleanerLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CleanerQuery, CleanerQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CleanerQuery, CleanerQueryVariables>(CleanerDocument, options);
        }
// @ts-ignore
export function useCleanerSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CleanerQuery, CleanerQueryVariables>): Apollo.UseSuspenseQueryResult<CleanerQuery, CleanerQueryVariables>;
export function useCleanerSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CleanerQuery, CleanerQueryVariables>): Apollo.UseSuspenseQueryResult<CleanerQuery | undefined, CleanerQueryVariables>;
export function useCleanerSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CleanerQuery, CleanerQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CleanerQuery, CleanerQueryVariables>(CleanerDocument, options);
        }
export type CleanerQueryHookResult = ReturnType<typeof useCleanerQuery>;
export type CleanerLazyQueryHookResult = ReturnType<typeof useCleanerLazyQuery>;
export type CleanerSuspenseQueryHookResult = ReturnType<typeof useCleanerSuspenseQuery>;
export type CleanerQueryResult = Apollo.QueryResult<CleanerQuery, CleanerQueryVariables>;
export const CreateCleanerDocument = gql`
    mutation CreateCleaner($input: CreateCleanerInput!) {
  createCleaner(input: $input) {
    id
  }
}
    `;
export type CreateCleanerMutationFn = Apollo.MutationFunction<CreateCleanerMutation, CreateCleanerMutationVariables>;

/**
 * __useCreateCleanerMutation__
 *
 * To run a mutation, you first call `useCreateCleanerMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateCleanerMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createCleanerMutation, { data, loading, error }] = useCreateCleanerMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateCleanerMutation(baseOptions?: Apollo.MutationHookOptions<CreateCleanerMutation, CreateCleanerMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateCleanerMutation, CreateCleanerMutationVariables>(CreateCleanerDocument, options);
      }
export type CreateCleanerMutationHookResult = ReturnType<typeof useCreateCleanerMutation>;
export type CreateCleanerMutationResult = Apollo.MutationResult<CreateCleanerMutation>;
export type CreateCleanerMutationOptions = Apollo.BaseMutationOptions<CreateCleanerMutation, CreateCleanerMutationVariables>;
export const UpdateCleanerDocument = gql`
    mutation UpdateCleaner($id: ID!, $input: UpdateCleanerInput!) {
  updateCleaner(id: $id, input: $input) {
    id
  }
}
    `;
export type UpdateCleanerMutationFn = Apollo.MutationFunction<UpdateCleanerMutation, UpdateCleanerMutationVariables>;

/**
 * __useUpdateCleanerMutation__
 *
 * To run a mutation, you first call `useUpdateCleanerMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCleanerMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCleanerMutation, { data, loading, error }] = useUpdateCleanerMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateCleanerMutation(baseOptions?: Apollo.MutationHookOptions<UpdateCleanerMutation, UpdateCleanerMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateCleanerMutation, UpdateCleanerMutationVariables>(UpdateCleanerDocument, options);
      }
export type UpdateCleanerMutationHookResult = ReturnType<typeof useUpdateCleanerMutation>;
export type UpdateCleanerMutationResult = Apollo.MutationResult<UpdateCleanerMutation>;
export type UpdateCleanerMutationOptions = Apollo.BaseMutationOptions<UpdateCleanerMutation, UpdateCleanerMutationVariables>;
export const AssignCleanerToTeamDocument = gql`
    mutation AssignCleanerToTeam($cleanerId: ID!, $teamId: ID!) {
  assignCleanerToTeam(cleanerId: $cleanerId, teamId: $teamId) {
    id
  }
}
    `;
export type AssignCleanerToTeamMutationFn = Apollo.MutationFunction<AssignCleanerToTeamMutation, AssignCleanerToTeamMutationVariables>;

/**
 * __useAssignCleanerToTeamMutation__
 *
 * To run a mutation, you first call `useAssignCleanerToTeamMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useAssignCleanerToTeamMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [assignCleanerToTeamMutation, { data, loading, error }] = useAssignCleanerToTeamMutation({
 *   variables: {
 *      cleanerId: // value for 'cleanerId'
 *      teamId: // value for 'teamId'
 *   },
 * });
 */
export function useAssignCleanerToTeamMutation(baseOptions?: Apollo.MutationHookOptions<AssignCleanerToTeamMutation, AssignCleanerToTeamMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<AssignCleanerToTeamMutation, AssignCleanerToTeamMutationVariables>(AssignCleanerToTeamDocument, options);
      }
export type AssignCleanerToTeamMutationHookResult = ReturnType<typeof useAssignCleanerToTeamMutation>;
export type AssignCleanerToTeamMutationResult = Apollo.MutationResult<AssignCleanerToTeamMutation>;
export type AssignCleanerToTeamMutationOptions = Apollo.BaseMutationOptions<AssignCleanerToTeamMutation, AssignCleanerToTeamMutationVariables>;
export const CreateAdminDocument = gql`
    mutation CreateAdmin($createAdminInput: CreateAdminInput!) {
  createAdmin(createAdminInput: $createAdminInput) {
    id
    email
    role
    isActive
  }
}
    `;
export type CreateAdminMutationFn = Apollo.MutationFunction<CreateAdminMutation, CreateAdminMutationVariables>;

/**
 * __useCreateAdminMutation__
 *
 * To run a mutation, you first call `useCreateAdminMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateAdminMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createAdminMutation, { data, loading, error }] = useCreateAdminMutation({
 *   variables: {
 *      createAdminInput: // value for 'createAdminInput'
 *   },
 * });
 */
export function useCreateAdminMutation(baseOptions?: Apollo.MutationHookOptions<CreateAdminMutation, CreateAdminMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateAdminMutation, CreateAdminMutationVariables>(CreateAdminDocument, options);
      }
export type CreateAdminMutationHookResult = ReturnType<typeof useCreateAdminMutation>;
export type CreateAdminMutationResult = Apollo.MutationResult<CreateAdminMutation>;
export type CreateAdminMutationOptions = Apollo.BaseMutationOptions<CreateAdminMutation, CreateAdminMutationVariables>;
export const CurrentAdminDocument = gql`
    query CurrentAdmin {
  currentAdmin {
    id
    role
    scope
    tenantId
    tenantLabelOverrides {
      locale
      roles {
        ANALYST
        CUSTOMER_SUPPORT
        FINANCE
        OPS_MANAGER
        SCHEDULER
        TENANT_OWNER
      }
    }
  }
}
    `;

/**
 * __useCurrentAdminQuery__
 *
 * To run a query within a React component, call `useCurrentAdminQuery` and pass it any options that fit your needs.
 * When your component renders, `useCurrentAdminQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCurrentAdminQuery({
 *   variables: {
 *   },
 * });
 */
export function useCurrentAdminQuery(baseOptions?: Apollo.QueryHookOptions<CurrentAdminQuery, CurrentAdminQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CurrentAdminQuery, CurrentAdminQueryVariables>(CurrentAdminDocument, options);
      }
export function useCurrentAdminLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CurrentAdminQuery, CurrentAdminQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CurrentAdminQuery, CurrentAdminQueryVariables>(CurrentAdminDocument, options);
        }
// @ts-ignore
export function useCurrentAdminSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CurrentAdminQuery, CurrentAdminQueryVariables>): Apollo.UseSuspenseQueryResult<CurrentAdminQuery, CurrentAdminQueryVariables>;
export function useCurrentAdminSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CurrentAdminQuery, CurrentAdminQueryVariables>): Apollo.UseSuspenseQueryResult<CurrentAdminQuery | undefined, CurrentAdminQueryVariables>;
export function useCurrentAdminSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CurrentAdminQuery, CurrentAdminQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CurrentAdminQuery, CurrentAdminQueryVariables>(CurrentAdminDocument, options);
        }
export type CurrentAdminQueryHookResult = ReturnType<typeof useCurrentAdminQuery>;
export type CurrentAdminLazyQueryHookResult = ReturnType<typeof useCurrentAdminLazyQuery>;
export type CurrentAdminSuspenseQueryHookResult = ReturnType<typeof useCurrentAdminSuspenseQuery>;
export type CurrentAdminQueryResult = Apollo.QueryResult<CurrentAdminQuery, CurrentAdminQueryVariables>;
export const CustomersDocument = gql`
    query Customers($paging: OffsetPaging, $filter: CustomerFilter, $sorting: [CustomerSort!]) {
  customers(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      fullName
      email
      phone
    }
  }
}
    `;

/**
 * __useCustomersQuery__
 *
 * To run a query within a React component, call `useCustomersQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomersQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useCustomersQuery(baseOptions?: Apollo.QueryHookOptions<CustomersQuery, CustomersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomersQuery, CustomersQueryVariables>(CustomersDocument, options);
      }
export function useCustomersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomersQuery, CustomersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomersQuery, CustomersQueryVariables>(CustomersDocument, options);
        }
// @ts-ignore
export function useCustomersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomersQuery, CustomersQueryVariables>): Apollo.UseSuspenseQueryResult<CustomersQuery, CustomersQueryVariables>;
export function useCustomersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomersQuery, CustomersQueryVariables>): Apollo.UseSuspenseQueryResult<CustomersQuery | undefined, CustomersQueryVariables>;
export function useCustomersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomersQuery, CustomersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomersQuery, CustomersQueryVariables>(CustomersDocument, options);
        }
export type CustomersQueryHookResult = ReturnType<typeof useCustomersQuery>;
export type CustomersLazyQueryHookResult = ReturnType<typeof useCustomersLazyQuery>;
export type CustomersSuspenseQueryHookResult = ReturnType<typeof useCustomersSuspenseQuery>;
export type CustomersQueryResult = Apollo.QueryResult<CustomersQuery, CustomersQueryVariables>;
export const CustomersByExactEmailDocument = gql`
    query CustomersByExactEmail($filter: CustomerFilter!, $paging: OffsetPaging) {
  customers(filter: $filter, paging: $paging) {
    nodes {
      id
      fullName
      email
      phone
    }
  }
}
    `;

/**
 * __useCustomersByExactEmailQuery__
 *
 * To run a query within a React component, call `useCustomersByExactEmailQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomersByExactEmailQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomersByExactEmailQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *      paging: // value for 'paging'
 *   },
 * });
 */
export function useCustomersByExactEmailQuery(baseOptions: Apollo.QueryHookOptions<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables> & ({ variables: CustomersByExactEmailQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>(CustomersByExactEmailDocument, options);
      }
export function useCustomersByExactEmailLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>(CustomersByExactEmailDocument, options);
        }
// @ts-ignore
export function useCustomersByExactEmailSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>): Apollo.UseSuspenseQueryResult<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>;
export function useCustomersByExactEmailSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>): Apollo.UseSuspenseQueryResult<CustomersByExactEmailQuery | undefined, CustomersByExactEmailQueryVariables>;
export function useCustomersByExactEmailSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>(CustomersByExactEmailDocument, options);
        }
export type CustomersByExactEmailQueryHookResult = ReturnType<typeof useCustomersByExactEmailQuery>;
export type CustomersByExactEmailLazyQueryHookResult = ReturnType<typeof useCustomersByExactEmailLazyQuery>;
export type CustomersByExactEmailSuspenseQueryHookResult = ReturnType<typeof useCustomersByExactEmailSuspenseQuery>;
export type CustomersByExactEmailQueryResult = Apollo.QueryResult<CustomersByExactEmailQuery, CustomersByExactEmailQueryVariables>;
export const CustomerDocument = gql`
    query Customer($id: ID!) {
  customer(id: $id) {
    id
    fullName
    email
    phone
    notes
    properties(paging: { limit: 100 }) {
      nodes {
        id
        label
        addressLine1
        addressLine2
        city
        region
        postalCode
        accessNotes
      }
      pageInfo {
        hasNextPage
      }
    }
  }
}
    `;

/**
 * __useCustomerQuery__
 *
 * To run a query within a React component, call `useCustomerQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomerQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomerQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCustomerQuery(baseOptions: Apollo.QueryHookOptions<CustomerQuery, CustomerQueryVariables> & ({ variables: CustomerQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomerQuery, CustomerQueryVariables>(CustomerDocument, options);
      }
export function useCustomerLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomerQuery, CustomerQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomerQuery, CustomerQueryVariables>(CustomerDocument, options);
        }
// @ts-ignore
export function useCustomerSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomerQuery, CustomerQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerQuery, CustomerQueryVariables>;
export function useCustomerSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerQuery, CustomerQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerQuery | undefined, CustomerQueryVariables>;
export function useCustomerSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerQuery, CustomerQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomerQuery, CustomerQueryVariables>(CustomerDocument, options);
        }
export type CustomerQueryHookResult = ReturnType<typeof useCustomerQuery>;
export type CustomerLazyQueryHookResult = ReturnType<typeof useCustomerLazyQuery>;
export type CustomerSuspenseQueryHookResult = ReturnType<typeof useCustomerSuspenseQuery>;
export type CustomerQueryResult = Apollo.QueryResult<CustomerQuery, CustomerQueryVariables>;
export const CreateCustomerDocument = gql`
    mutation CreateCustomer($input: CreateCustomerInput!) {
  createCustomer(input: $input) {
    id
  }
}
    `;
export type CreateCustomerMutationFn = Apollo.MutationFunction<CreateCustomerMutation, CreateCustomerMutationVariables>;

/**
 * __useCreateCustomerMutation__
 *
 * To run a mutation, you first call `useCreateCustomerMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateCustomerMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createCustomerMutation, { data, loading, error }] = useCreateCustomerMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateCustomerMutation(baseOptions?: Apollo.MutationHookOptions<CreateCustomerMutation, CreateCustomerMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateCustomerMutation, CreateCustomerMutationVariables>(CreateCustomerDocument, options);
      }
export type CreateCustomerMutationHookResult = ReturnType<typeof useCreateCustomerMutation>;
export type CreateCustomerMutationResult = Apollo.MutationResult<CreateCustomerMutation>;
export type CreateCustomerMutationOptions = Apollo.BaseMutationOptions<CreateCustomerMutation, CreateCustomerMutationVariables>;
export const UpdateCustomerDocument = gql`
    mutation UpdateCustomer($id: ID!, $input: UpdateCustomerInput!) {
  updateCustomer(id: $id, input: $input) {
    id
  }
}
    `;
export type UpdateCustomerMutationFn = Apollo.MutationFunction<UpdateCustomerMutation, UpdateCustomerMutationVariables>;

/**
 * __useUpdateCustomerMutation__
 *
 * To run a mutation, you first call `useUpdateCustomerMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateCustomerMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateCustomerMutation, { data, loading, error }] = useUpdateCustomerMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateCustomerMutation(baseOptions?: Apollo.MutationHookOptions<UpdateCustomerMutation, UpdateCustomerMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateCustomerMutation, UpdateCustomerMutationVariables>(UpdateCustomerDocument, options);
      }
export type UpdateCustomerMutationHookResult = ReturnType<typeof useUpdateCustomerMutation>;
export type UpdateCustomerMutationResult = Apollo.MutationResult<UpdateCustomerMutation>;
export type UpdateCustomerMutationOptions = Apollo.BaseMutationOptions<UpdateCustomerMutation, UpdateCustomerMutationVariables>;
export const CustomerBalanceDocument = gql`
    query CustomerBalance($customerId: ID!) {
  customerBalance(customerId: $customerId) {
    outstandingMinorUnits
    creditMinorUnits
  }
}
    `;

/**
 * __useCustomerBalanceQuery__
 *
 * To run a query within a React component, call `useCustomerBalanceQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomerBalanceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomerBalanceQuery({
 *   variables: {
 *      customerId: // value for 'customerId'
 *   },
 * });
 */
export function useCustomerBalanceQuery(baseOptions: Apollo.QueryHookOptions<CustomerBalanceQuery, CustomerBalanceQueryVariables> & ({ variables: CustomerBalanceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomerBalanceQuery, CustomerBalanceQueryVariables>(CustomerBalanceDocument, options);
      }
export function useCustomerBalanceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomerBalanceQuery, CustomerBalanceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomerBalanceQuery, CustomerBalanceQueryVariables>(CustomerBalanceDocument, options);
        }
// @ts-ignore
export function useCustomerBalanceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomerBalanceQuery, CustomerBalanceQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerBalanceQuery, CustomerBalanceQueryVariables>;
export function useCustomerBalanceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerBalanceQuery, CustomerBalanceQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerBalanceQuery | undefined, CustomerBalanceQueryVariables>;
export function useCustomerBalanceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerBalanceQuery, CustomerBalanceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomerBalanceQuery, CustomerBalanceQueryVariables>(CustomerBalanceDocument, options);
        }
export type CustomerBalanceQueryHookResult = ReturnType<typeof useCustomerBalanceQuery>;
export type CustomerBalanceLazyQueryHookResult = ReturnType<typeof useCustomerBalanceLazyQuery>;
export type CustomerBalanceSuspenseQueryHookResult = ReturnType<typeof useCustomerBalanceSuspenseQuery>;
export type CustomerBalanceQueryResult = Apollo.QueryResult<CustomerBalanceQuery, CustomerBalanceQueryVariables>;
export const CustomerLoyaltyDocument = gql`
    query CustomerLoyalty($customerId: ID!) {
  customerLoyalty(customerId: $customerId) {
    paidTransactionCount
    lifetimeSpendMinorUnits
  }
}
    `;

/**
 * __useCustomerLoyaltyQuery__
 *
 * To run a query within a React component, call `useCustomerLoyaltyQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomerLoyaltyQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomerLoyaltyQuery({
 *   variables: {
 *      customerId: // value for 'customerId'
 *   },
 * });
 */
export function useCustomerLoyaltyQuery(baseOptions: Apollo.QueryHookOptions<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables> & ({ variables: CustomerLoyaltyQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>(CustomerLoyaltyDocument, options);
      }
export function useCustomerLoyaltyLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>(CustomerLoyaltyDocument, options);
        }
// @ts-ignore
export function useCustomerLoyaltySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>;
export function useCustomerLoyaltySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerLoyaltyQuery | undefined, CustomerLoyaltyQueryVariables>;
export function useCustomerLoyaltySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>(CustomerLoyaltyDocument, options);
        }
export type CustomerLoyaltyQueryHookResult = ReturnType<typeof useCustomerLoyaltyQuery>;
export type CustomerLoyaltyLazyQueryHookResult = ReturnType<typeof useCustomerLoyaltyLazyQuery>;
export type CustomerLoyaltySuspenseQueryHookResult = ReturnType<typeof useCustomerLoyaltySuspenseQuery>;
export type CustomerLoyaltyQueryResult = Apollo.QueryResult<CustomerLoyaltyQuery, CustomerLoyaltyQueryVariables>;
export const DisableAdminDocument = gql`
    mutation DisableAdmin($id: ID!) {
  disableAdmin(id: $id) {
    id
    email
    role
    isActive
  }
}
    `;
export type DisableAdminMutationFn = Apollo.MutationFunction<DisableAdminMutation, DisableAdminMutationVariables>;

/**
 * __useDisableAdminMutation__
 *
 * To run a mutation, you first call `useDisableAdminMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDisableAdminMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [disableAdminMutation, { data, loading, error }] = useDisableAdminMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDisableAdminMutation(baseOptions?: Apollo.MutationHookOptions<DisableAdminMutation, DisableAdminMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DisableAdminMutation, DisableAdminMutationVariables>(DisableAdminDocument, options);
      }
export type DisableAdminMutationHookResult = ReturnType<typeof useDisableAdminMutation>;
export type DisableAdminMutationResult = Apollo.MutationResult<DisableAdminMutation>;
export type DisableAdminMutationOptions = Apollo.BaseMutationOptions<DisableAdminMutation, DisableAdminMutationVariables>;
export const JobsDocument = gql`
    query Jobs($paging: OffsetPaging, $filter: CleaningJobFilter, $sorting: [CleaningJobSort!]) {
  jobs(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      ...JobFields
    }
  }
}
    ${JobFieldsFragmentDoc}`;

/**
 * __useJobsQuery__
 *
 * To run a query within a React component, call `useJobsQuery` and pass it any options that fit your needs.
 * When your component renders, `useJobsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useJobsQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useJobsQuery(baseOptions?: Apollo.QueryHookOptions<JobsQuery, JobsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<JobsQuery, JobsQueryVariables>(JobsDocument, options);
      }
export function useJobsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<JobsQuery, JobsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<JobsQuery, JobsQueryVariables>(JobsDocument, options);
        }
// @ts-ignore
export function useJobsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<JobsQuery, JobsQueryVariables>): Apollo.UseSuspenseQueryResult<JobsQuery, JobsQueryVariables>;
export function useJobsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<JobsQuery, JobsQueryVariables>): Apollo.UseSuspenseQueryResult<JobsQuery | undefined, JobsQueryVariables>;
export function useJobsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<JobsQuery, JobsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<JobsQuery, JobsQueryVariables>(JobsDocument, options);
        }
export type JobsQueryHookResult = ReturnType<typeof useJobsQuery>;
export type JobsLazyQueryHookResult = ReturnType<typeof useJobsLazyQuery>;
export type JobsSuspenseQueryHookResult = ReturnType<typeof useJobsSuspenseQuery>;
export type JobsQueryResult = Apollo.QueryResult<JobsQuery, JobsQueryVariables>;
export const JobDocument = gql`
    query Job($id: ID!) {
  job(id: $id) {
    ...JobFields
  }
}
    ${JobFieldsFragmentDoc}`;

/**
 * __useJobQuery__
 *
 * To run a query within a React component, call `useJobQuery` and pass it any options that fit your needs.
 * When your component renders, `useJobQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useJobQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useJobQuery(baseOptions: Apollo.QueryHookOptions<JobQuery, JobQueryVariables> & ({ variables: JobQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<JobQuery, JobQueryVariables>(JobDocument, options);
      }
export function useJobLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<JobQuery, JobQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<JobQuery, JobQueryVariables>(JobDocument, options);
        }
// @ts-ignore
export function useJobSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<JobQuery, JobQueryVariables>): Apollo.UseSuspenseQueryResult<JobQuery, JobQueryVariables>;
export function useJobSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<JobQuery, JobQueryVariables>): Apollo.UseSuspenseQueryResult<JobQuery | undefined, JobQueryVariables>;
export function useJobSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<JobQuery, JobQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<JobQuery, JobQueryVariables>(JobDocument, options);
        }
export type JobQueryHookResult = ReturnType<typeof useJobQuery>;
export type JobLazyQueryHookResult = ReturnType<typeof useJobLazyQuery>;
export type JobSuspenseQueryHookResult = ReturnType<typeof useJobSuspenseQuery>;
export type JobQueryResult = Apollo.QueryResult<JobQuery, JobQueryVariables>;
export const JobByBookingDocument = gql`
    query JobByBooking($bookingId: ID!) {
  jobs(filter: { booking: { id: { eq: $bookingId } } }, paging: { limit: 1 }) {
    nodes {
      id
    }
  }
}
    `;

/**
 * __useJobByBookingQuery__
 *
 * To run a query within a React component, call `useJobByBookingQuery` and pass it any options that fit your needs.
 * When your component renders, `useJobByBookingQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useJobByBookingQuery({
 *   variables: {
 *      bookingId: // value for 'bookingId'
 *   },
 * });
 */
export function useJobByBookingQuery(baseOptions: Apollo.QueryHookOptions<JobByBookingQuery, JobByBookingQueryVariables> & ({ variables: JobByBookingQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<JobByBookingQuery, JobByBookingQueryVariables>(JobByBookingDocument, options);
      }
export function useJobByBookingLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<JobByBookingQuery, JobByBookingQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<JobByBookingQuery, JobByBookingQueryVariables>(JobByBookingDocument, options);
        }
// @ts-ignore
export function useJobByBookingSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<JobByBookingQuery, JobByBookingQueryVariables>): Apollo.UseSuspenseQueryResult<JobByBookingQuery, JobByBookingQueryVariables>;
export function useJobByBookingSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<JobByBookingQuery, JobByBookingQueryVariables>): Apollo.UseSuspenseQueryResult<JobByBookingQuery | undefined, JobByBookingQueryVariables>;
export function useJobByBookingSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<JobByBookingQuery, JobByBookingQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<JobByBookingQuery, JobByBookingQueryVariables>(JobByBookingDocument, options);
        }
export type JobByBookingQueryHookResult = ReturnType<typeof useJobByBookingQuery>;
export type JobByBookingLazyQueryHookResult = ReturnType<typeof useJobByBookingLazyQuery>;
export type JobByBookingSuspenseQueryHookResult = ReturnType<typeof useJobByBookingSuspenseQuery>;
export type JobByBookingQueryResult = Apollo.QueryResult<JobByBookingQuery, JobByBookingQueryVariables>;
export const CreateJobFromBookingDocument = gql`
    mutation CreateJobFromBooking($input: CreateJobFromBookingInput!) {
  createJobFromBooking(input: $input) {
    ...JobFields
  }
}
    ${JobFieldsFragmentDoc}`;
export type CreateJobFromBookingMutationFn = Apollo.MutationFunction<CreateJobFromBookingMutation, CreateJobFromBookingMutationVariables>;

/**
 * __useCreateJobFromBookingMutation__
 *
 * To run a mutation, you first call `useCreateJobFromBookingMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateJobFromBookingMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createJobFromBookingMutation, { data, loading, error }] = useCreateJobFromBookingMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateJobFromBookingMutation(baseOptions?: Apollo.MutationHookOptions<CreateJobFromBookingMutation, CreateJobFromBookingMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateJobFromBookingMutation, CreateJobFromBookingMutationVariables>(CreateJobFromBookingDocument, options);
      }
export type CreateJobFromBookingMutationHookResult = ReturnType<typeof useCreateJobFromBookingMutation>;
export type CreateJobFromBookingMutationResult = Apollo.MutationResult<CreateJobFromBookingMutation>;
export type CreateJobFromBookingMutationOptions = Apollo.BaseMutationOptions<CreateJobFromBookingMutation, CreateJobFromBookingMutationVariables>;
export const AssignTeamToJobDocument = gql`
    mutation AssignTeamToJob($input: AssignTeamToJobInput!) {
  assignTeamToJob(input: $input) {
    ...JobFields
  }
}
    ${JobFieldsFragmentDoc}`;
export type AssignTeamToJobMutationFn = Apollo.MutationFunction<AssignTeamToJobMutation, AssignTeamToJobMutationVariables>;

/**
 * __useAssignTeamToJobMutation__
 *
 * To run a mutation, you first call `useAssignTeamToJobMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useAssignTeamToJobMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [assignTeamToJobMutation, { data, loading, error }] = useAssignTeamToJobMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useAssignTeamToJobMutation(baseOptions?: Apollo.MutationHookOptions<AssignTeamToJobMutation, AssignTeamToJobMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<AssignTeamToJobMutation, AssignTeamToJobMutationVariables>(AssignTeamToJobDocument, options);
      }
export type AssignTeamToJobMutationHookResult = ReturnType<typeof useAssignTeamToJobMutation>;
export type AssignTeamToJobMutationResult = Apollo.MutationResult<AssignTeamToJobMutation>;
export type AssignTeamToJobMutationOptions = Apollo.BaseMutationOptions<AssignTeamToJobMutation, AssignTeamToJobMutationVariables>;
export const CompleteChecklistItemDocument = gql`
    mutation CompleteChecklistItem($input: CompleteChecklistItemInput!) {
  completeChecklistItem(input: $input) {
    ...JobFields
  }
}
    ${JobFieldsFragmentDoc}`;
export type CompleteChecklistItemMutationFn = Apollo.MutationFunction<CompleteChecklistItemMutation, CompleteChecklistItemMutationVariables>;

/**
 * __useCompleteChecklistItemMutation__
 *
 * To run a mutation, you first call `useCompleteChecklistItemMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCompleteChecklistItemMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [completeChecklistItemMutation, { data, loading, error }] = useCompleteChecklistItemMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCompleteChecklistItemMutation(baseOptions?: Apollo.MutationHookOptions<CompleteChecklistItemMutation, CompleteChecklistItemMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CompleteChecklistItemMutation, CompleteChecklistItemMutationVariables>(CompleteChecklistItemDocument, options);
      }
export type CompleteChecklistItemMutationHookResult = ReturnType<typeof useCompleteChecklistItemMutation>;
export type CompleteChecklistItemMutationResult = Apollo.MutationResult<CompleteChecklistItemMutation>;
export type CompleteChecklistItemMutationOptions = Apollo.BaseMutationOptions<CompleteChecklistItemMutation, CompleteChecklistItemMutationVariables>;
export const CompleteJobDocument = gql`
    mutation CompleteJob($input: CompleteJobInput!) {
  completeJob(input: $input) {
    ...JobFields
  }
}
    ${JobFieldsFragmentDoc}`;
export type CompleteJobMutationFn = Apollo.MutationFunction<CompleteJobMutation, CompleteJobMutationVariables>;

/**
 * __useCompleteJobMutation__
 *
 * To run a mutation, you first call `useCompleteJobMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCompleteJobMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [completeJobMutation, { data, loading, error }] = useCompleteJobMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCompleteJobMutation(baseOptions?: Apollo.MutationHookOptions<CompleteJobMutation, CompleteJobMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CompleteJobMutation, CompleteJobMutationVariables>(CompleteJobDocument, options);
      }
export type CompleteJobMutationHookResult = ReturnType<typeof useCompleteJobMutation>;
export type CompleteJobMutationResult = Apollo.MutationResult<CompleteJobMutation>;
export type CompleteJobMutationOptions = Apollo.BaseMutationOptions<CompleteJobMutation, CompleteJobMutationVariables>;
export const LaundryOrdersDocument = gql`
    query LaundryOrders($paging: OffsetPaging, $filter: LaundryOrderFilter, $sorting: [LaundryOrderSort!]) {
  laundryOrders(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      ...LaundryOrderRow
    }
  }
}
    ${LaundryOrderRowFragmentDoc}`;

/**
 * __useLaundryOrdersQuery__
 *
 * To run a query within a React component, call `useLaundryOrdersQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryOrdersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryOrdersQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useLaundryOrdersQuery(baseOptions?: Apollo.QueryHookOptions<LaundryOrdersQuery, LaundryOrdersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryOrdersQuery, LaundryOrdersQueryVariables>(LaundryOrdersDocument, options);
      }
export function useLaundryOrdersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryOrdersQuery, LaundryOrdersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryOrdersQuery, LaundryOrdersQueryVariables>(LaundryOrdersDocument, options);
        }
// @ts-ignore
export function useLaundryOrdersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryOrdersQuery, LaundryOrdersQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryOrdersQuery, LaundryOrdersQueryVariables>;
export function useLaundryOrdersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryOrdersQuery, LaundryOrdersQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryOrdersQuery | undefined, LaundryOrdersQueryVariables>;
export function useLaundryOrdersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryOrdersQuery, LaundryOrdersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryOrdersQuery, LaundryOrdersQueryVariables>(LaundryOrdersDocument, options);
        }
export type LaundryOrdersQueryHookResult = ReturnType<typeof useLaundryOrdersQuery>;
export type LaundryOrdersLazyQueryHookResult = ReturnType<typeof useLaundryOrdersLazyQuery>;
export type LaundryOrdersSuspenseQueryHookResult = ReturnType<typeof useLaundryOrdersSuspenseQuery>;
export type LaundryOrdersQueryResult = Apollo.QueryResult<LaundryOrdersQuery, LaundryOrdersQueryVariables>;
export const CustomerLaundryOrdersDocument = gql`
    query CustomerLaundryOrders($customerId: ID!, $limit: Int!, $offset: Int!) {
  laundryOrders(
    paging: { limit: $limit, offset: $offset }
    filter: { customerId: { eq: $customerId } }
    sorting: [{ field: createdAt, direction: DESC }, { field: id, direction: DESC }]
  ) {
    totalCount
    nodes {
      id
      status
      totalMinorUnits
      createdAt
    }
  }
}
    `;

/**
 * __useCustomerLaundryOrdersQuery__
 *
 * To run a query within a React component, call `useCustomerLaundryOrdersQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomerLaundryOrdersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomerLaundryOrdersQuery({
 *   variables: {
 *      customerId: // value for 'customerId'
 *      limit: // value for 'limit'
 *      offset: // value for 'offset'
 *   },
 * });
 */
export function useCustomerLaundryOrdersQuery(baseOptions: Apollo.QueryHookOptions<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables> & ({ variables: CustomerLaundryOrdersQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>(CustomerLaundryOrdersDocument, options);
      }
export function useCustomerLaundryOrdersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>(CustomerLaundryOrdersDocument, options);
        }
// @ts-ignore
export function useCustomerLaundryOrdersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>;
export function useCustomerLaundryOrdersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerLaundryOrdersQuery | undefined, CustomerLaundryOrdersQueryVariables>;
export function useCustomerLaundryOrdersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>(CustomerLaundryOrdersDocument, options);
        }
export type CustomerLaundryOrdersQueryHookResult = ReturnType<typeof useCustomerLaundryOrdersQuery>;
export type CustomerLaundryOrdersLazyQueryHookResult = ReturnType<typeof useCustomerLaundryOrdersLazyQuery>;
export type CustomerLaundryOrdersSuspenseQueryHookResult = ReturnType<typeof useCustomerLaundryOrdersSuspenseQuery>;
export type CustomerLaundryOrdersQueryResult = Apollo.QueryResult<CustomerLaundryOrdersQuery, CustomerLaundryOrdersQueryVariables>;
export const LaundryOrderDocument = gql`
    query LaundryOrder($id: ID!) {
  laundryOrder(id: $id) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;

/**
 * __useLaundryOrderQuery__
 *
 * To run a query within a React component, call `useLaundryOrderQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryOrderQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryOrderQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useLaundryOrderQuery(baseOptions: Apollo.QueryHookOptions<LaundryOrderQuery, LaundryOrderQueryVariables> & ({ variables: LaundryOrderQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryOrderQuery, LaundryOrderQueryVariables>(LaundryOrderDocument, options);
      }
export function useLaundryOrderLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryOrderQuery, LaundryOrderQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryOrderQuery, LaundryOrderQueryVariables>(LaundryOrderDocument, options);
        }
// @ts-ignore
export function useLaundryOrderSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryOrderQuery, LaundryOrderQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryOrderQuery, LaundryOrderQueryVariables>;
export function useLaundryOrderSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryOrderQuery, LaundryOrderQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryOrderQuery | undefined, LaundryOrderQueryVariables>;
export function useLaundryOrderSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryOrderQuery, LaundryOrderQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryOrderQuery, LaundryOrderQueryVariables>(LaundryOrderDocument, options);
        }
export type LaundryOrderQueryHookResult = ReturnType<typeof useLaundryOrderQuery>;
export type LaundryOrderLazyQueryHookResult = ReturnType<typeof useLaundryOrderLazyQuery>;
export type LaundryOrderSuspenseQueryHookResult = ReturnType<typeof useLaundryOrderSuspenseQuery>;
export type LaundryOrderQueryResult = Apollo.QueryResult<LaundryOrderQuery, LaundryOrderQueryVariables>;
export const PreviewLaundryOrderPriceDocument = gql`
    query PreviewLaundryOrderPrice($input: PriceLaundryOrderInput!) {
  previewLaundryOrderPrice(input: $input) {
    estimatedTotalMinorUnits
    lines {
      serviceId
      addOnId
      description
      unit
      quantity
      rateMinorUnits
      amountMinorUnits
      minimumChargeMinorUnits
      minimumChargeApplied
    }
  }
}
    `;

/**
 * __usePreviewLaundryOrderPriceQuery__
 *
 * To run a query within a React component, call `usePreviewLaundryOrderPriceQuery` and pass it any options that fit your needs.
 * When your component renders, `usePreviewLaundryOrderPriceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePreviewLaundryOrderPriceQuery({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function usePreviewLaundryOrderPriceQuery(baseOptions: Apollo.QueryHookOptions<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables> & ({ variables: PreviewLaundryOrderPriceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>(PreviewLaundryOrderPriceDocument, options);
      }
export function usePreviewLaundryOrderPriceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>(PreviewLaundryOrderPriceDocument, options);
        }
// @ts-ignore
export function usePreviewLaundryOrderPriceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>): Apollo.UseSuspenseQueryResult<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>;
export function usePreviewLaundryOrderPriceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>): Apollo.UseSuspenseQueryResult<PreviewLaundryOrderPriceQuery | undefined, PreviewLaundryOrderPriceQueryVariables>;
export function usePreviewLaundryOrderPriceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>(PreviewLaundryOrderPriceDocument, options);
        }
export type PreviewLaundryOrderPriceQueryHookResult = ReturnType<typeof usePreviewLaundryOrderPriceQuery>;
export type PreviewLaundryOrderPriceLazyQueryHookResult = ReturnType<typeof usePreviewLaundryOrderPriceLazyQuery>;
export type PreviewLaundryOrderPriceSuspenseQueryHookResult = ReturnType<typeof usePreviewLaundryOrderPriceSuspenseQuery>;
export type PreviewLaundryOrderPriceQueryResult = Apollo.QueryResult<PreviewLaundryOrderPriceQuery, PreviewLaundryOrderPriceQueryVariables>;
export const ReceiveLaundryOrderDocument = gql`
    mutation ReceiveLaundryOrder($input: ReceiveLaundryOrderInput!) {
  receiveLaundryOrder(input: $input) {
    id
  }
}
    `;
export type ReceiveLaundryOrderMutationFn = Apollo.MutationFunction<ReceiveLaundryOrderMutation, ReceiveLaundryOrderMutationVariables>;

/**
 * __useReceiveLaundryOrderMutation__
 *
 * To run a mutation, you first call `useReceiveLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useReceiveLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [receiveLaundryOrderMutation, { data, loading, error }] = useReceiveLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useReceiveLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<ReceiveLaundryOrderMutation, ReceiveLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ReceiveLaundryOrderMutation, ReceiveLaundryOrderMutationVariables>(ReceiveLaundryOrderDocument, options);
      }
export type ReceiveLaundryOrderMutationHookResult = ReturnType<typeof useReceiveLaundryOrderMutation>;
export type ReceiveLaundryOrderMutationResult = Apollo.MutationResult<ReceiveLaundryOrderMutation>;
export type ReceiveLaundryOrderMutationOptions = Apollo.BaseMutationOptions<ReceiveLaundryOrderMutation, ReceiveLaundryOrderMutationVariables>;
export const WeighLaundryOrderDocument = gql`
    mutation WeighLaundryOrder($input: WeighLaundryOrderInput!) {
  weighLaundryOrder(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type WeighLaundryOrderMutationFn = Apollo.MutationFunction<WeighLaundryOrderMutation, WeighLaundryOrderMutationVariables>;

/**
 * __useWeighLaundryOrderMutation__
 *
 * To run a mutation, you first call `useWeighLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useWeighLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [weighLaundryOrderMutation, { data, loading, error }] = useWeighLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useWeighLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<WeighLaundryOrderMutation, WeighLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<WeighLaundryOrderMutation, WeighLaundryOrderMutationVariables>(WeighLaundryOrderDocument, options);
      }
export type WeighLaundryOrderMutationHookResult = ReturnType<typeof useWeighLaundryOrderMutation>;
export type WeighLaundryOrderMutationResult = Apollo.MutationResult<WeighLaundryOrderMutation>;
export type WeighLaundryOrderMutationOptions = Apollo.BaseMutationOptions<WeighLaundryOrderMutation, WeighLaundryOrderMutationVariables>;
export const PriceLaundryOrderDocument = gql`
    mutation PriceLaundryOrder($input: PriceLaundryOrderInput!) {
  priceLaundryOrder(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type PriceLaundryOrderMutationFn = Apollo.MutationFunction<PriceLaundryOrderMutation, PriceLaundryOrderMutationVariables>;

/**
 * __usePriceLaundryOrderMutation__
 *
 * To run a mutation, you first call `usePriceLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `usePriceLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [priceLaundryOrderMutation, { data, loading, error }] = usePriceLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function usePriceLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<PriceLaundryOrderMutation, PriceLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<PriceLaundryOrderMutation, PriceLaundryOrderMutationVariables>(PriceLaundryOrderDocument, options);
      }
export type PriceLaundryOrderMutationHookResult = ReturnType<typeof usePriceLaundryOrderMutation>;
export type PriceLaundryOrderMutationResult = Apollo.MutationResult<PriceLaundryOrderMutation>;
export type PriceLaundryOrderMutationOptions = Apollo.BaseMutationOptions<PriceLaundryOrderMutation, PriceLaundryOrderMutationVariables>;
export const MarkLaundryOrderAwaitingPaymentDocument = gql`
    mutation MarkLaundryOrderAwaitingPayment($input: LaundryOrderRefInput!) {
  markLaundryOrderAwaitingPayment(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderAwaitingPaymentMutationFn = Apollo.MutationFunction<MarkLaundryOrderAwaitingPaymentMutation, MarkLaundryOrderAwaitingPaymentMutationVariables>;

/**
 * __useMarkLaundryOrderAwaitingPaymentMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderAwaitingPaymentMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderAwaitingPaymentMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderAwaitingPaymentMutation, { data, loading, error }] = useMarkLaundryOrderAwaitingPaymentMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderAwaitingPaymentMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderAwaitingPaymentMutation, MarkLaundryOrderAwaitingPaymentMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderAwaitingPaymentMutation, MarkLaundryOrderAwaitingPaymentMutationVariables>(MarkLaundryOrderAwaitingPaymentDocument, options);
      }
export type MarkLaundryOrderAwaitingPaymentMutationHookResult = ReturnType<typeof useMarkLaundryOrderAwaitingPaymentMutation>;
export type MarkLaundryOrderAwaitingPaymentMutationResult = Apollo.MutationResult<MarkLaundryOrderAwaitingPaymentMutation>;
export type MarkLaundryOrderAwaitingPaymentMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderAwaitingPaymentMutation, MarkLaundryOrderAwaitingPaymentMutationVariables>;
export const MarkLaundryOrderPaidDocument = gql`
    mutation MarkLaundryOrderPaid($input: LaundryOrderRefInput!) {
  markLaundryOrderPaid(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderPaidMutationFn = Apollo.MutationFunction<MarkLaundryOrderPaidMutation, MarkLaundryOrderPaidMutationVariables>;

/**
 * __useMarkLaundryOrderPaidMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderPaidMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderPaidMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderPaidMutation, { data, loading, error }] = useMarkLaundryOrderPaidMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderPaidMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderPaidMutation, MarkLaundryOrderPaidMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderPaidMutation, MarkLaundryOrderPaidMutationVariables>(MarkLaundryOrderPaidDocument, options);
      }
export type MarkLaundryOrderPaidMutationHookResult = ReturnType<typeof useMarkLaundryOrderPaidMutation>;
export type MarkLaundryOrderPaidMutationResult = Apollo.MutationResult<MarkLaundryOrderPaidMutation>;
export type MarkLaundryOrderPaidMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderPaidMutation, MarkLaundryOrderPaidMutationVariables>;
export const StartLaundryProcessingDocument = gql`
    mutation StartLaundryProcessing($input: LaundryOrderRefInput!) {
  startLaundryProcessing(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type StartLaundryProcessingMutationFn = Apollo.MutationFunction<StartLaundryProcessingMutation, StartLaundryProcessingMutationVariables>;

/**
 * __useStartLaundryProcessingMutation__
 *
 * To run a mutation, you first call `useStartLaundryProcessingMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useStartLaundryProcessingMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [startLaundryProcessingMutation, { data, loading, error }] = useStartLaundryProcessingMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useStartLaundryProcessingMutation(baseOptions?: Apollo.MutationHookOptions<StartLaundryProcessingMutation, StartLaundryProcessingMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<StartLaundryProcessingMutation, StartLaundryProcessingMutationVariables>(StartLaundryProcessingDocument, options);
      }
export type StartLaundryProcessingMutationHookResult = ReturnType<typeof useStartLaundryProcessingMutation>;
export type StartLaundryProcessingMutationResult = Apollo.MutationResult<StartLaundryProcessingMutation>;
export type StartLaundryProcessingMutationOptions = Apollo.BaseMutationOptions<StartLaundryProcessingMutation, StartLaundryProcessingMutationVariables>;
export const MarkLaundryOrderReadyDocument = gql`
    mutation MarkLaundryOrderReady($input: LaundryOrderRefInput!) {
  markLaundryOrderReady(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderReadyMutationFn = Apollo.MutationFunction<MarkLaundryOrderReadyMutation, MarkLaundryOrderReadyMutationVariables>;

/**
 * __useMarkLaundryOrderReadyMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderReadyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderReadyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderReadyMutation, { data, loading, error }] = useMarkLaundryOrderReadyMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderReadyMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderReadyMutation, MarkLaundryOrderReadyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderReadyMutation, MarkLaundryOrderReadyMutationVariables>(MarkLaundryOrderReadyDocument, options);
      }
export type MarkLaundryOrderReadyMutationHookResult = ReturnType<typeof useMarkLaundryOrderReadyMutation>;
export type MarkLaundryOrderReadyMutationResult = Apollo.MutationResult<MarkLaundryOrderReadyMutation>;
export type MarkLaundryOrderReadyMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderReadyMutation, MarkLaundryOrderReadyMutationVariables>;
export const MarkLaundryOrderAwaitingPickupDocument = gql`
    mutation MarkLaundryOrderAwaitingPickup($input: LaundryOrderRefInput!) {
  markLaundryOrderAwaitingPickup(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderAwaitingPickupMutationFn = Apollo.MutationFunction<MarkLaundryOrderAwaitingPickupMutation, MarkLaundryOrderAwaitingPickupMutationVariables>;

/**
 * __useMarkLaundryOrderAwaitingPickupMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderAwaitingPickupMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderAwaitingPickupMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderAwaitingPickupMutation, { data, loading, error }] = useMarkLaundryOrderAwaitingPickupMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderAwaitingPickupMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderAwaitingPickupMutation, MarkLaundryOrderAwaitingPickupMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderAwaitingPickupMutation, MarkLaundryOrderAwaitingPickupMutationVariables>(MarkLaundryOrderAwaitingPickupDocument, options);
      }
export type MarkLaundryOrderAwaitingPickupMutationHookResult = ReturnType<typeof useMarkLaundryOrderAwaitingPickupMutation>;
export type MarkLaundryOrderAwaitingPickupMutationResult = Apollo.MutationResult<MarkLaundryOrderAwaitingPickupMutation>;
export type MarkLaundryOrderAwaitingPickupMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderAwaitingPickupMutation, MarkLaundryOrderAwaitingPickupMutationVariables>;
export const MarkLaundryOrderAwaitingDeliveryDocument = gql`
    mutation MarkLaundryOrderAwaitingDelivery($input: LaundryOrderRefInput!) {
  markLaundryOrderAwaitingDelivery(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderAwaitingDeliveryMutationFn = Apollo.MutationFunction<MarkLaundryOrderAwaitingDeliveryMutation, MarkLaundryOrderAwaitingDeliveryMutationVariables>;

/**
 * __useMarkLaundryOrderAwaitingDeliveryMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderAwaitingDeliveryMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderAwaitingDeliveryMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderAwaitingDeliveryMutation, { data, loading, error }] = useMarkLaundryOrderAwaitingDeliveryMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderAwaitingDeliveryMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderAwaitingDeliveryMutation, MarkLaundryOrderAwaitingDeliveryMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderAwaitingDeliveryMutation, MarkLaundryOrderAwaitingDeliveryMutationVariables>(MarkLaundryOrderAwaitingDeliveryDocument, options);
      }
export type MarkLaundryOrderAwaitingDeliveryMutationHookResult = ReturnType<typeof useMarkLaundryOrderAwaitingDeliveryMutation>;
export type MarkLaundryOrderAwaitingDeliveryMutationResult = Apollo.MutationResult<MarkLaundryOrderAwaitingDeliveryMutation>;
export type MarkLaundryOrderAwaitingDeliveryMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderAwaitingDeliveryMutation, MarkLaundryOrderAwaitingDeliveryMutationVariables>;
export const CompleteLaundryOrderDocument = gql`
    mutation CompleteLaundryOrder($input: LaundryOrderRefInput!) {
  completeLaundryOrder(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type CompleteLaundryOrderMutationFn = Apollo.MutationFunction<CompleteLaundryOrderMutation, CompleteLaundryOrderMutationVariables>;

/**
 * __useCompleteLaundryOrderMutation__
 *
 * To run a mutation, you first call `useCompleteLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCompleteLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [completeLaundryOrderMutation, { data, loading, error }] = useCompleteLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCompleteLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<CompleteLaundryOrderMutation, CompleteLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CompleteLaundryOrderMutation, CompleteLaundryOrderMutationVariables>(CompleteLaundryOrderDocument, options);
      }
export type CompleteLaundryOrderMutationHookResult = ReturnType<typeof useCompleteLaundryOrderMutation>;
export type CompleteLaundryOrderMutationResult = Apollo.MutationResult<CompleteLaundryOrderMutation>;
export type CompleteLaundryOrderMutationOptions = Apollo.BaseMutationOptions<CompleteLaundryOrderMutation, CompleteLaundryOrderMutationVariables>;
export const CancelLaundryOrderDocument = gql`
    mutation CancelLaundryOrder($input: LaundryOrderRefInput!) {
  cancelLaundryOrder(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type CancelLaundryOrderMutationFn = Apollo.MutationFunction<CancelLaundryOrderMutation, CancelLaundryOrderMutationVariables>;

/**
 * __useCancelLaundryOrderMutation__
 *
 * To run a mutation, you first call `useCancelLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCancelLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [cancelLaundryOrderMutation, { data, loading, error }] = useCancelLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCancelLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<CancelLaundryOrderMutation, CancelLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CancelLaundryOrderMutation, CancelLaundryOrderMutationVariables>(CancelLaundryOrderDocument, options);
      }
export type CancelLaundryOrderMutationHookResult = ReturnType<typeof useCancelLaundryOrderMutation>;
export type CancelLaundryOrderMutationResult = Apollo.MutationResult<CancelLaundryOrderMutation>;
export type CancelLaundryOrderMutationOptions = Apollo.BaseMutationOptions<CancelLaundryOrderMutation, CancelLaundryOrderMutationVariables>;
export const RejectLaundryOrderDocument = gql`
    mutation RejectLaundryOrder($input: LaundryOrderRefInput!) {
  rejectLaundryOrder(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type RejectLaundryOrderMutationFn = Apollo.MutationFunction<RejectLaundryOrderMutation, RejectLaundryOrderMutationVariables>;

/**
 * __useRejectLaundryOrderMutation__
 *
 * To run a mutation, you first call `useRejectLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRejectLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [rejectLaundryOrderMutation, { data, loading, error }] = useRejectLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useRejectLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<RejectLaundryOrderMutation, RejectLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RejectLaundryOrderMutation, RejectLaundryOrderMutationVariables>(RejectLaundryOrderDocument, options);
      }
export type RejectLaundryOrderMutationHookResult = ReturnType<typeof useRejectLaundryOrderMutation>;
export type RejectLaundryOrderMutationResult = Apollo.MutationResult<RejectLaundryOrderMutation>;
export type RejectLaundryOrderMutationOptions = Apollo.BaseMutationOptions<RejectLaundryOrderMutation, RejectLaundryOrderMutationVariables>;
export const MarkLaundryOrderLostDocument = gql`
    mutation MarkLaundryOrderLost($input: LaundryOrderRefInput!) {
  markLaundryOrderLost(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderLostMutationFn = Apollo.MutationFunction<MarkLaundryOrderLostMutation, MarkLaundryOrderLostMutationVariables>;

/**
 * __useMarkLaundryOrderLostMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderLostMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderLostMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderLostMutation, { data, loading, error }] = useMarkLaundryOrderLostMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderLostMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderLostMutation, MarkLaundryOrderLostMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderLostMutation, MarkLaundryOrderLostMutationVariables>(MarkLaundryOrderLostDocument, options);
      }
export type MarkLaundryOrderLostMutationHookResult = ReturnType<typeof useMarkLaundryOrderLostMutation>;
export type MarkLaundryOrderLostMutationResult = Apollo.MutationResult<MarkLaundryOrderLostMutation>;
export type MarkLaundryOrderLostMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderLostMutation, MarkLaundryOrderLostMutationVariables>;
export const MarkLaundryOrderDamagedDocument = gql`
    mutation MarkLaundryOrderDamaged($input: LaundryOrderRefInput!) {
  markLaundryOrderDamaged(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type MarkLaundryOrderDamagedMutationFn = Apollo.MutationFunction<MarkLaundryOrderDamagedMutation, MarkLaundryOrderDamagedMutationVariables>;

/**
 * __useMarkLaundryOrderDamagedMutation__
 *
 * To run a mutation, you first call `useMarkLaundryOrderDamagedMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useMarkLaundryOrderDamagedMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [markLaundryOrderDamagedMutation, { data, loading, error }] = useMarkLaundryOrderDamagedMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useMarkLaundryOrderDamagedMutation(baseOptions?: Apollo.MutationHookOptions<MarkLaundryOrderDamagedMutation, MarkLaundryOrderDamagedMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<MarkLaundryOrderDamagedMutation, MarkLaundryOrderDamagedMutationVariables>(MarkLaundryOrderDamagedDocument, options);
      }
export type MarkLaundryOrderDamagedMutationHookResult = ReturnType<typeof useMarkLaundryOrderDamagedMutation>;
export type MarkLaundryOrderDamagedMutationResult = Apollo.MutationResult<MarkLaundryOrderDamagedMutation>;
export type MarkLaundryOrderDamagedMutationOptions = Apollo.BaseMutationOptions<MarkLaundryOrderDamagedMutation, MarkLaundryOrderDamagedMutationVariables>;
export const RefundLaundryOrderDocument = gql`
    mutation RefundLaundryOrder($input: LaundryOrderRefInput!) {
  refundLaundryOrder(input: $input) {
    ...LaundryOrderDetail
  }
}
    ${LaundryOrderDetailFragmentDoc}`;
export type RefundLaundryOrderMutationFn = Apollo.MutationFunction<RefundLaundryOrderMutation, RefundLaundryOrderMutationVariables>;

/**
 * __useRefundLaundryOrderMutation__
 *
 * To run a mutation, you first call `useRefundLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRefundLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [refundLaundryOrderMutation, { data, loading, error }] = useRefundLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useRefundLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<RefundLaundryOrderMutation, RefundLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RefundLaundryOrderMutation, RefundLaundryOrderMutationVariables>(RefundLaundryOrderDocument, options);
      }
export type RefundLaundryOrderMutationHookResult = ReturnType<typeof useRefundLaundryOrderMutation>;
export type RefundLaundryOrderMutationResult = Apollo.MutationResult<RefundLaundryOrderMutation>;
export type RefundLaundryOrderMutationOptions = Apollo.BaseMutationOptions<RefundLaundryOrderMutation, RefundLaundryOrderMutationVariables>;
export const LoginDocument = gql`
    mutation Login($loginInput: LoginInput!) {
  login(loginInput: $loginInput) {
    success
    admin {
      id
      role
      scope
      tenantId
    }
  }
}
    `;
export type LoginMutationFn = Apollo.MutationFunction<LoginMutation, LoginMutationVariables>;

/**
 * __useLoginMutation__
 *
 * To run a mutation, you first call `useLoginMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLoginMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [loginMutation, { data, loading, error }] = useLoginMutation({
 *   variables: {
 *      loginInput: // value for 'loginInput'
 *   },
 * });
 */
export function useLoginMutation(baseOptions?: Apollo.MutationHookOptions<LoginMutation, LoginMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<LoginMutation, LoginMutationVariables>(LoginDocument, options);
      }
export type LoginMutationHookResult = ReturnType<typeof useLoginMutation>;
export type LoginMutationResult = Apollo.MutationResult<LoginMutation>;
export type LoginMutationOptions = Apollo.BaseMutationOptions<LoginMutation, LoginMutationVariables>;
export const LaundryLogisticsDocument = gql`
    query LaundryLogistics($laundryOrderId: ID!) {
  laundryLogistics(laundryOrderId: $laundryOrderId) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;

/**
 * __useLaundryLogisticsQuery__
 *
 * To run a query within a React component, call `useLaundryLogisticsQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryLogisticsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryLogisticsQuery({
 *   variables: {
 *      laundryOrderId: // value for 'laundryOrderId'
 *   },
 * });
 */
export function useLaundryLogisticsQuery(baseOptions: Apollo.QueryHookOptions<LaundryLogisticsQuery, LaundryLogisticsQueryVariables> & ({ variables: LaundryLogisticsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>(LaundryLogisticsDocument, options);
      }
export function useLaundryLogisticsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>(LaundryLogisticsDocument, options);
        }
// @ts-ignore
export function useLaundryLogisticsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>;
export function useLaundryLogisticsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryLogisticsQuery | undefined, LaundryLogisticsQueryVariables>;
export function useLaundryLogisticsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>(LaundryLogisticsDocument, options);
        }
export type LaundryLogisticsQueryHookResult = ReturnType<typeof useLaundryLogisticsQuery>;
export type LaundryLogisticsLazyQueryHookResult = ReturnType<typeof useLaundryLogisticsLazyQuery>;
export type LaundryLogisticsSuspenseQueryHookResult = ReturnType<typeof useLaundryLogisticsSuspenseQuery>;
export type LaundryLogisticsQueryResult = Apollo.QueryResult<LaundryLogisticsQuery, LaundryLogisticsQueryVariables>;
export const AssignableLaundryLogisticsStaffDocument = gql`
    query AssignableLaundryLogisticsStaff {
  assignableLaundryLogisticsStaff {
    id
    email
  }
}
    `;

/**
 * __useAssignableLaundryLogisticsStaffQuery__
 *
 * To run a query within a React component, call `useAssignableLaundryLogisticsStaffQuery` and pass it any options that fit your needs.
 * When your component renders, `useAssignableLaundryLogisticsStaffQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAssignableLaundryLogisticsStaffQuery({
 *   variables: {
 *   },
 * });
 */
export function useAssignableLaundryLogisticsStaffQuery(baseOptions?: Apollo.QueryHookOptions<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>(AssignableLaundryLogisticsStaffDocument, options);
      }
export function useAssignableLaundryLogisticsStaffLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>(AssignableLaundryLogisticsStaffDocument, options);
        }
// @ts-ignore
export function useAssignableLaundryLogisticsStaffSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>): Apollo.UseSuspenseQueryResult<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>;
export function useAssignableLaundryLogisticsStaffSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>): Apollo.UseSuspenseQueryResult<AssignableLaundryLogisticsStaffQuery | undefined, AssignableLaundryLogisticsStaffQueryVariables>;
export function useAssignableLaundryLogisticsStaffSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>(AssignableLaundryLogisticsStaffDocument, options);
        }
export type AssignableLaundryLogisticsStaffQueryHookResult = ReturnType<typeof useAssignableLaundryLogisticsStaffQuery>;
export type AssignableLaundryLogisticsStaffLazyQueryHookResult = ReturnType<typeof useAssignableLaundryLogisticsStaffLazyQuery>;
export type AssignableLaundryLogisticsStaffSuspenseQueryHookResult = ReturnType<typeof useAssignableLaundryLogisticsStaffSuspenseQuery>;
export type AssignableLaundryLogisticsStaffQueryResult = Apollo.QueryResult<AssignableLaundryLogisticsStaffQuery, AssignableLaundryLogisticsStaffQueryVariables>;
export const CreateLaundryReturnDeliveryLegDocument = gql`
    mutation CreateLaundryReturnDeliveryLeg($input: CreateLaundryReturnDeliveryLegInput!) {
  createLaundryReturnDeliveryLeg(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type CreateLaundryReturnDeliveryLegMutationFn = Apollo.MutationFunction<CreateLaundryReturnDeliveryLegMutation, CreateLaundryReturnDeliveryLegMutationVariables>;

/**
 * __useCreateLaundryReturnDeliveryLegMutation__
 *
 * To run a mutation, you first call `useCreateLaundryReturnDeliveryLegMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateLaundryReturnDeliveryLegMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createLaundryReturnDeliveryLegMutation, { data, loading, error }] = useCreateLaundryReturnDeliveryLegMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateLaundryReturnDeliveryLegMutation(baseOptions?: Apollo.MutationHookOptions<CreateLaundryReturnDeliveryLegMutation, CreateLaundryReturnDeliveryLegMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateLaundryReturnDeliveryLegMutation, CreateLaundryReturnDeliveryLegMutationVariables>(CreateLaundryReturnDeliveryLegDocument, options);
      }
export type CreateLaundryReturnDeliveryLegMutationHookResult = ReturnType<typeof useCreateLaundryReturnDeliveryLegMutation>;
export type CreateLaundryReturnDeliveryLegMutationResult = Apollo.MutationResult<CreateLaundryReturnDeliveryLegMutation>;
export type CreateLaundryReturnDeliveryLegMutationOptions = Apollo.BaseMutationOptions<CreateLaundryReturnDeliveryLegMutation, CreateLaundryReturnDeliveryLegMutationVariables>;
export const ScheduleLaundryLogisticsLegDocument = gql`
    mutation ScheduleLaundryLogisticsLeg($input: ScheduleLaundryLogisticsLegInput!) {
  scheduleLaundryLogisticsLeg(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type ScheduleLaundryLogisticsLegMutationFn = Apollo.MutationFunction<ScheduleLaundryLogisticsLegMutation, ScheduleLaundryLogisticsLegMutationVariables>;

/**
 * __useScheduleLaundryLogisticsLegMutation__
 *
 * To run a mutation, you first call `useScheduleLaundryLogisticsLegMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useScheduleLaundryLogisticsLegMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [scheduleLaundryLogisticsLegMutation, { data, loading, error }] = useScheduleLaundryLogisticsLegMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useScheduleLaundryLogisticsLegMutation(baseOptions?: Apollo.MutationHookOptions<ScheduleLaundryLogisticsLegMutation, ScheduleLaundryLogisticsLegMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ScheduleLaundryLogisticsLegMutation, ScheduleLaundryLogisticsLegMutationVariables>(ScheduleLaundryLogisticsLegDocument, options);
      }
export type ScheduleLaundryLogisticsLegMutationHookResult = ReturnType<typeof useScheduleLaundryLogisticsLegMutation>;
export type ScheduleLaundryLogisticsLegMutationResult = Apollo.MutationResult<ScheduleLaundryLogisticsLegMutation>;
export type ScheduleLaundryLogisticsLegMutationOptions = Apollo.BaseMutationOptions<ScheduleLaundryLogisticsLegMutation, ScheduleLaundryLogisticsLegMutationVariables>;
export const AssignLaundryLogisticsStaffDocument = gql`
    mutation AssignLaundryLogisticsStaff($input: AssignLaundryLogisticsStaffInput!) {
  assignLaundryLogisticsStaff(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type AssignLaundryLogisticsStaffMutationFn = Apollo.MutationFunction<AssignLaundryLogisticsStaffMutation, AssignLaundryLogisticsStaffMutationVariables>;

/**
 * __useAssignLaundryLogisticsStaffMutation__
 *
 * To run a mutation, you first call `useAssignLaundryLogisticsStaffMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useAssignLaundryLogisticsStaffMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [assignLaundryLogisticsStaffMutation, { data, loading, error }] = useAssignLaundryLogisticsStaffMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useAssignLaundryLogisticsStaffMutation(baseOptions?: Apollo.MutationHookOptions<AssignLaundryLogisticsStaffMutation, AssignLaundryLogisticsStaffMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<AssignLaundryLogisticsStaffMutation, AssignLaundryLogisticsStaffMutationVariables>(AssignLaundryLogisticsStaffDocument, options);
      }
export type AssignLaundryLogisticsStaffMutationHookResult = ReturnType<typeof useAssignLaundryLogisticsStaffMutation>;
export type AssignLaundryLogisticsStaffMutationResult = Apollo.MutationResult<AssignLaundryLogisticsStaffMutation>;
export type AssignLaundryLogisticsStaffMutationOptions = Apollo.BaseMutationOptions<AssignLaundryLogisticsStaffMutation, AssignLaundryLogisticsStaffMutationVariables>;
export const StartLaundryLogisticsLegDocument = gql`
    mutation StartLaundryLogisticsLeg($input: LaundryLogisticsLegRefInput!) {
  startLaundryLogisticsLeg(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type StartLaundryLogisticsLegMutationFn = Apollo.MutationFunction<StartLaundryLogisticsLegMutation, StartLaundryLogisticsLegMutationVariables>;

/**
 * __useStartLaundryLogisticsLegMutation__
 *
 * To run a mutation, you first call `useStartLaundryLogisticsLegMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useStartLaundryLogisticsLegMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [startLaundryLogisticsLegMutation, { data, loading, error }] = useStartLaundryLogisticsLegMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useStartLaundryLogisticsLegMutation(baseOptions?: Apollo.MutationHookOptions<StartLaundryLogisticsLegMutation, StartLaundryLogisticsLegMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<StartLaundryLogisticsLegMutation, StartLaundryLogisticsLegMutationVariables>(StartLaundryLogisticsLegDocument, options);
      }
export type StartLaundryLogisticsLegMutationHookResult = ReturnType<typeof useStartLaundryLogisticsLegMutation>;
export type StartLaundryLogisticsLegMutationResult = Apollo.MutationResult<StartLaundryLogisticsLegMutation>;
export type StartLaundryLogisticsLegMutationOptions = Apollo.BaseMutationOptions<StartLaundryLogisticsLegMutation, StartLaundryLogisticsLegMutationVariables>;
export const FailLaundryLogisticsLegDocument = gql`
    mutation FailLaundryLogisticsLeg($input: LaundryLogisticsReasonInput!) {
  failLaundryLogisticsLeg(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type FailLaundryLogisticsLegMutationFn = Apollo.MutationFunction<FailLaundryLogisticsLegMutation, FailLaundryLogisticsLegMutationVariables>;

/**
 * __useFailLaundryLogisticsLegMutation__
 *
 * To run a mutation, you first call `useFailLaundryLogisticsLegMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useFailLaundryLogisticsLegMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [failLaundryLogisticsLegMutation, { data, loading, error }] = useFailLaundryLogisticsLegMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useFailLaundryLogisticsLegMutation(baseOptions?: Apollo.MutationHookOptions<FailLaundryLogisticsLegMutation, FailLaundryLogisticsLegMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<FailLaundryLogisticsLegMutation, FailLaundryLogisticsLegMutationVariables>(FailLaundryLogisticsLegDocument, options);
      }
export type FailLaundryLogisticsLegMutationHookResult = ReturnType<typeof useFailLaundryLogisticsLegMutation>;
export type FailLaundryLogisticsLegMutationResult = Apollo.MutationResult<FailLaundryLogisticsLegMutation>;
export type FailLaundryLogisticsLegMutationOptions = Apollo.BaseMutationOptions<FailLaundryLogisticsLegMutation, FailLaundryLogisticsLegMutationVariables>;
export const CompleteLaundryLogisticsLegDocument = gql`
    mutation CompleteLaundryLogisticsLeg($input: LaundryLogisticsLegRefInput!) {
  completeLaundryLogisticsLeg(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type CompleteLaundryLogisticsLegMutationFn = Apollo.MutationFunction<CompleteLaundryLogisticsLegMutation, CompleteLaundryLogisticsLegMutationVariables>;

/**
 * __useCompleteLaundryLogisticsLegMutation__
 *
 * To run a mutation, you first call `useCompleteLaundryLogisticsLegMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCompleteLaundryLogisticsLegMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [completeLaundryLogisticsLegMutation, { data, loading, error }] = useCompleteLaundryLogisticsLegMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCompleteLaundryLogisticsLegMutation(baseOptions?: Apollo.MutationHookOptions<CompleteLaundryLogisticsLegMutation, CompleteLaundryLogisticsLegMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CompleteLaundryLogisticsLegMutation, CompleteLaundryLogisticsLegMutationVariables>(CompleteLaundryLogisticsLegDocument, options);
      }
export type CompleteLaundryLogisticsLegMutationHookResult = ReturnType<typeof useCompleteLaundryLogisticsLegMutation>;
export type CompleteLaundryLogisticsLegMutationResult = Apollo.MutationResult<CompleteLaundryLogisticsLegMutation>;
export type CompleteLaundryLogisticsLegMutationOptions = Apollo.BaseMutationOptions<CompleteLaundryLogisticsLegMutation, CompleteLaundryLogisticsLegMutationVariables>;
export const CancelLaundryLogisticsLegDocument = gql`
    mutation CancelLaundryLogisticsLeg($input: LaundryLogisticsReasonInput!) {
  cancelLaundryLogisticsLeg(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type CancelLaundryLogisticsLegMutationFn = Apollo.MutationFunction<CancelLaundryLogisticsLegMutation, CancelLaundryLogisticsLegMutationVariables>;

/**
 * __useCancelLaundryLogisticsLegMutation__
 *
 * To run a mutation, you first call `useCancelLaundryLogisticsLegMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCancelLaundryLogisticsLegMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [cancelLaundryLogisticsLegMutation, { data, loading, error }] = useCancelLaundryLogisticsLegMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCancelLaundryLogisticsLegMutation(baseOptions?: Apollo.MutationHookOptions<CancelLaundryLogisticsLegMutation, CancelLaundryLogisticsLegMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CancelLaundryLogisticsLegMutation, CancelLaundryLogisticsLegMutationVariables>(CancelLaundryLogisticsLegDocument, options);
      }
export type CancelLaundryLogisticsLegMutationHookResult = ReturnType<typeof useCancelLaundryLogisticsLegMutation>;
export type CancelLaundryLogisticsLegMutationResult = Apollo.MutationResult<CancelLaundryLogisticsLegMutation>;
export type CancelLaundryLogisticsLegMutationOptions = Apollo.BaseMutationOptions<CancelLaundryLogisticsLegMutation, CancelLaundryLogisticsLegMutationVariables>;
export const ChangeLaundryLogisticsFeeDocument = gql`
    mutation ChangeLaundryLogisticsFee($input: ChangeLaundryLogisticsFeeInput!) {
  changeLaundryLogisticsFee(input: $input) {
    ...LaundryLogisticsLeg
  }
}
    ${LaundryLogisticsLegFragmentDoc}`;
export type ChangeLaundryLogisticsFeeMutationFn = Apollo.MutationFunction<ChangeLaundryLogisticsFeeMutation, ChangeLaundryLogisticsFeeMutationVariables>;

/**
 * __useChangeLaundryLogisticsFeeMutation__
 *
 * To run a mutation, you first call `useChangeLaundryLogisticsFeeMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useChangeLaundryLogisticsFeeMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [changeLaundryLogisticsFeeMutation, { data, loading, error }] = useChangeLaundryLogisticsFeeMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useChangeLaundryLogisticsFeeMutation(baseOptions?: Apollo.MutationHookOptions<ChangeLaundryLogisticsFeeMutation, ChangeLaundryLogisticsFeeMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ChangeLaundryLogisticsFeeMutation, ChangeLaundryLogisticsFeeMutationVariables>(ChangeLaundryLogisticsFeeDocument, options);
      }
export type ChangeLaundryLogisticsFeeMutationHookResult = ReturnType<typeof useChangeLaundryLogisticsFeeMutation>;
export type ChangeLaundryLogisticsFeeMutationResult = Apollo.MutationResult<ChangeLaundryLogisticsFeeMutation>;
export type ChangeLaundryLogisticsFeeMutationOptions = Apollo.BaseMutationOptions<ChangeLaundryLogisticsFeeMutation, ChangeLaundryLogisticsFeeMutationVariables>;
export const LogoutDocument = gql`
    mutation Logout {
  logout
}
    `;
export type LogoutMutationFn = Apollo.MutationFunction<LogoutMutation, LogoutMutationVariables>;

/**
 * __useLogoutMutation__
 *
 * To run a mutation, you first call `useLogoutMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLogoutMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [logoutMutation, { data, loading, error }] = useLogoutMutation({
 *   variables: {
 *   },
 * });
 */
export function useLogoutMutation(baseOptions?: Apollo.MutationHookOptions<LogoutMutation, LogoutMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<LogoutMutation, LogoutMutationVariables>(LogoutDocument, options);
      }
export type LogoutMutationHookResult = ReturnType<typeof useLogoutMutation>;
export type LogoutMutationResult = Apollo.MutationResult<LogoutMutation>;
export type LogoutMutationOptions = Apollo.BaseMutationOptions<LogoutMutation, LogoutMutationVariables>;
export const PromotionsDocument = gql`
    query Promotions($paging: OffsetPaging, $filter: PromotionFilter, $sorting: [PromotionSort!]) {
  promotions(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      ...PromotionRow
    }
  }
}
    ${PromotionRowFragmentDoc}`;

/**
 * __usePromotionsQuery__
 *
 * To run a query within a React component, call `usePromotionsQuery` and pass it any options that fit your needs.
 * When your component renders, `usePromotionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePromotionsQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function usePromotionsQuery(baseOptions?: Apollo.QueryHookOptions<PromotionsQuery, PromotionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PromotionsQuery, PromotionsQueryVariables>(PromotionsDocument, options);
      }
export function usePromotionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PromotionsQuery, PromotionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PromotionsQuery, PromotionsQueryVariables>(PromotionsDocument, options);
        }
// @ts-ignore
export function usePromotionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PromotionsQuery, PromotionsQueryVariables>): Apollo.UseSuspenseQueryResult<PromotionsQuery, PromotionsQueryVariables>;
export function usePromotionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PromotionsQuery, PromotionsQueryVariables>): Apollo.UseSuspenseQueryResult<PromotionsQuery | undefined, PromotionsQueryVariables>;
export function usePromotionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PromotionsQuery, PromotionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PromotionsQuery, PromotionsQueryVariables>(PromotionsDocument, options);
        }
export type PromotionsQueryHookResult = ReturnType<typeof usePromotionsQuery>;
export type PromotionsLazyQueryHookResult = ReturnType<typeof usePromotionsLazyQuery>;
export type PromotionsSuspenseQueryHookResult = ReturnType<typeof usePromotionsSuspenseQuery>;
export type PromotionsQueryResult = Apollo.QueryResult<PromotionsQuery, PromotionsQueryVariables>;
export const PromotionDocument = gql`
    query Promotion($id: ID!) {
  promotion(id: $id) {
    ...PromotionRow
  }
}
    ${PromotionRowFragmentDoc}`;

/**
 * __usePromotionQuery__
 *
 * To run a query within a React component, call `usePromotionQuery` and pass it any options that fit your needs.
 * When your component renders, `usePromotionQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = usePromotionQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function usePromotionQuery(baseOptions: Apollo.QueryHookOptions<PromotionQuery, PromotionQueryVariables> & ({ variables: PromotionQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<PromotionQuery, PromotionQueryVariables>(PromotionDocument, options);
      }
export function usePromotionLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<PromotionQuery, PromotionQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<PromotionQuery, PromotionQueryVariables>(PromotionDocument, options);
        }
// @ts-ignore
export function usePromotionSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<PromotionQuery, PromotionQueryVariables>): Apollo.UseSuspenseQueryResult<PromotionQuery, PromotionQueryVariables>;
export function usePromotionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PromotionQuery, PromotionQueryVariables>): Apollo.UseSuspenseQueryResult<PromotionQuery | undefined, PromotionQueryVariables>;
export function usePromotionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<PromotionQuery, PromotionQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<PromotionQuery, PromotionQueryVariables>(PromotionDocument, options);
        }
export type PromotionQueryHookResult = ReturnType<typeof usePromotionQuery>;
export type PromotionLazyQueryHookResult = ReturnType<typeof usePromotionLazyQuery>;
export type PromotionSuspenseQueryHookResult = ReturnType<typeof usePromotionSuspenseQuery>;
export type PromotionQueryResult = Apollo.QueryResult<PromotionQuery, PromotionQueryVariables>;
export const CreatePromotionDocument = gql`
    mutation CreatePromotion($input: CreatePromotionInput!) {
  createPromotion(input: $input) {
    ...PromotionRow
  }
}
    ${PromotionRowFragmentDoc}`;
export type CreatePromotionMutationFn = Apollo.MutationFunction<CreatePromotionMutation, CreatePromotionMutationVariables>;

/**
 * __useCreatePromotionMutation__
 *
 * To run a mutation, you first call `useCreatePromotionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreatePromotionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createPromotionMutation, { data, loading, error }] = useCreatePromotionMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreatePromotionMutation(baseOptions?: Apollo.MutationHookOptions<CreatePromotionMutation, CreatePromotionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreatePromotionMutation, CreatePromotionMutationVariables>(CreatePromotionDocument, options);
      }
export type CreatePromotionMutationHookResult = ReturnType<typeof useCreatePromotionMutation>;
export type CreatePromotionMutationResult = Apollo.MutationResult<CreatePromotionMutation>;
export type CreatePromotionMutationOptions = Apollo.BaseMutationOptions<CreatePromotionMutation, CreatePromotionMutationVariables>;
export const UpdatePromotionDocument = gql`
    mutation UpdatePromotion($id: ID!, $input: UpdatePromotionInput!) {
  updatePromotion(id: $id, input: $input) {
    ...PromotionRow
  }
}
    ${PromotionRowFragmentDoc}`;
export type UpdatePromotionMutationFn = Apollo.MutationFunction<UpdatePromotionMutation, UpdatePromotionMutationVariables>;

/**
 * __useUpdatePromotionMutation__
 *
 * To run a mutation, you first call `useUpdatePromotionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdatePromotionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updatePromotionMutation, { data, loading, error }] = useUpdatePromotionMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdatePromotionMutation(baseOptions?: Apollo.MutationHookOptions<UpdatePromotionMutation, UpdatePromotionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdatePromotionMutation, UpdatePromotionMutationVariables>(UpdatePromotionDocument, options);
      }
export type UpdatePromotionMutationHookResult = ReturnType<typeof useUpdatePromotionMutation>;
export type UpdatePromotionMutationResult = Apollo.MutationResult<UpdatePromotionMutation>;
export type UpdatePromotionMutationOptions = Apollo.BaseMutationOptions<UpdatePromotionMutation, UpdatePromotionMutationVariables>;
export const DeactivatePromotionDocument = gql`
    mutation DeactivatePromotion($id: ID!) {
  deactivatePromotion(id: $id) {
    ...PromotionRow
  }
}
    ${PromotionRowFragmentDoc}`;
export type DeactivatePromotionMutationFn = Apollo.MutationFunction<DeactivatePromotionMutation, DeactivatePromotionMutationVariables>;

/**
 * __useDeactivatePromotionMutation__
 *
 * To run a mutation, you first call `useDeactivatePromotionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeactivatePromotionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deactivatePromotionMutation, { data, loading, error }] = useDeactivatePromotionMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeactivatePromotionMutation(baseOptions?: Apollo.MutationHookOptions<DeactivatePromotionMutation, DeactivatePromotionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeactivatePromotionMutation, DeactivatePromotionMutationVariables>(DeactivatePromotionDocument, options);
      }
export type DeactivatePromotionMutationHookResult = ReturnType<typeof useDeactivatePromotionMutation>;
export type DeactivatePromotionMutationResult = Apollo.MutationResult<DeactivatePromotionMutation>;
export type DeactivatePromotionMutationOptions = Apollo.BaseMutationOptions<DeactivatePromotionMutation, DeactivatePromotionMutationVariables>;
export const ReactivatePromotionDocument = gql`
    mutation ReactivatePromotion($id: ID!) {
  reactivatePromotion(id: $id) {
    ...PromotionRow
  }
}
    ${PromotionRowFragmentDoc}`;
export type ReactivatePromotionMutationFn = Apollo.MutationFunction<ReactivatePromotionMutation, ReactivatePromotionMutationVariables>;

/**
 * __useReactivatePromotionMutation__
 *
 * To run a mutation, you first call `useReactivatePromotionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useReactivatePromotionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [reactivatePromotionMutation, { data, loading, error }] = useReactivatePromotionMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useReactivatePromotionMutation(baseOptions?: Apollo.MutationHookOptions<ReactivatePromotionMutation, ReactivatePromotionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ReactivatePromotionMutation, ReactivatePromotionMutationVariables>(ReactivatePromotionDocument, options);
      }
export type ReactivatePromotionMutationHookResult = ReturnType<typeof useReactivatePromotionMutation>;
export type ReactivatePromotionMutationResult = Apollo.MutationResult<ReactivatePromotionMutation>;
export type ReactivatePromotionMutationOptions = Apollo.BaseMutationOptions<ReactivatePromotionMutation, ReactivatePromotionMutationVariables>;
export const SelectablePromotionsForLaundryOrderDocument = gql`
    query SelectablePromotionsForLaundryOrder($laundryOrderId: ID!) {
  selectablePromotionsForLaundryOrder(laundryOrderId: $laundryOrderId) {
    ...PromotionRow
  }
}
    ${PromotionRowFragmentDoc}`;

/**
 * __useSelectablePromotionsForLaundryOrderQuery__
 *
 * To run a query within a React component, call `useSelectablePromotionsForLaundryOrderQuery` and pass it any options that fit your needs.
 * When your component renders, `useSelectablePromotionsForLaundryOrderQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSelectablePromotionsForLaundryOrderQuery({
 *   variables: {
 *      laundryOrderId: // value for 'laundryOrderId'
 *   },
 * });
 */
export function useSelectablePromotionsForLaundryOrderQuery(baseOptions: Apollo.QueryHookOptions<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables> & ({ variables: SelectablePromotionsForLaundryOrderQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>(SelectablePromotionsForLaundryOrderDocument, options);
      }
export function useSelectablePromotionsForLaundryOrderLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>(SelectablePromotionsForLaundryOrderDocument, options);
        }
// @ts-ignore
export function useSelectablePromotionsForLaundryOrderSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>): Apollo.UseSuspenseQueryResult<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>;
export function useSelectablePromotionsForLaundryOrderSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>): Apollo.UseSuspenseQueryResult<SelectablePromotionsForLaundryOrderQuery | undefined, SelectablePromotionsForLaundryOrderQueryVariables>;
export function useSelectablePromotionsForLaundryOrderSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>(SelectablePromotionsForLaundryOrderDocument, options);
        }
export type SelectablePromotionsForLaundryOrderQueryHookResult = ReturnType<typeof useSelectablePromotionsForLaundryOrderQuery>;
export type SelectablePromotionsForLaundryOrderLazyQueryHookResult = ReturnType<typeof useSelectablePromotionsForLaundryOrderLazyQuery>;
export type SelectablePromotionsForLaundryOrderSuspenseQueryHookResult = ReturnType<typeof useSelectablePromotionsForLaundryOrderSuspenseQuery>;
export type SelectablePromotionsForLaundryOrderQueryResult = Apollo.QueryResult<SelectablePromotionsForLaundryOrderQuery, SelectablePromotionsForLaundryOrderQueryVariables>;
export const LaundryOrderAppliedPromotionDocument = gql`
    query LaundryOrderAppliedPromotion($laundryOrderId: ID!) {
  laundryOrderAppliedPromotion(laundryOrderId: $laundryOrderId) {
    ...AppliedPromotionDetail
  }
}
    ${AppliedPromotionDetailFragmentDoc}`;

/**
 * __useLaundryOrderAppliedPromotionQuery__
 *
 * To run a query within a React component, call `useLaundryOrderAppliedPromotionQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryOrderAppliedPromotionQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryOrderAppliedPromotionQuery({
 *   variables: {
 *      laundryOrderId: // value for 'laundryOrderId'
 *   },
 * });
 */
export function useLaundryOrderAppliedPromotionQuery(baseOptions: Apollo.QueryHookOptions<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables> & ({ variables: LaundryOrderAppliedPromotionQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>(LaundryOrderAppliedPromotionDocument, options);
      }
export function useLaundryOrderAppliedPromotionLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>(LaundryOrderAppliedPromotionDocument, options);
        }
// @ts-ignore
export function useLaundryOrderAppliedPromotionSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>;
export function useLaundryOrderAppliedPromotionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryOrderAppliedPromotionQuery | undefined, LaundryOrderAppliedPromotionQueryVariables>;
export function useLaundryOrderAppliedPromotionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>(LaundryOrderAppliedPromotionDocument, options);
        }
export type LaundryOrderAppliedPromotionQueryHookResult = ReturnType<typeof useLaundryOrderAppliedPromotionQuery>;
export type LaundryOrderAppliedPromotionLazyQueryHookResult = ReturnType<typeof useLaundryOrderAppliedPromotionLazyQuery>;
export type LaundryOrderAppliedPromotionSuspenseQueryHookResult = ReturnType<typeof useLaundryOrderAppliedPromotionSuspenseQuery>;
export type LaundryOrderAppliedPromotionQueryResult = Apollo.QueryResult<LaundryOrderAppliedPromotionQuery, LaundryOrderAppliedPromotionQueryVariables>;
export const ApplyPromotionToLaundryOrderDocument = gql`
    mutation ApplyPromotionToLaundryOrder($input: ApplyPromotionToLaundryOrderInput!) {
  applyPromotionToLaundryOrder(input: $input) {
    ...AppliedPromotionDetail
  }
}
    ${AppliedPromotionDetailFragmentDoc}`;
export type ApplyPromotionToLaundryOrderMutationFn = Apollo.MutationFunction<ApplyPromotionToLaundryOrderMutation, ApplyPromotionToLaundryOrderMutationVariables>;

/**
 * __useApplyPromotionToLaundryOrderMutation__
 *
 * To run a mutation, you first call `useApplyPromotionToLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useApplyPromotionToLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [applyPromotionToLaundryOrderMutation, { data, loading, error }] = useApplyPromotionToLaundryOrderMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useApplyPromotionToLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<ApplyPromotionToLaundryOrderMutation, ApplyPromotionToLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ApplyPromotionToLaundryOrderMutation, ApplyPromotionToLaundryOrderMutationVariables>(ApplyPromotionToLaundryOrderDocument, options);
      }
export type ApplyPromotionToLaundryOrderMutationHookResult = ReturnType<typeof useApplyPromotionToLaundryOrderMutation>;
export type ApplyPromotionToLaundryOrderMutationResult = Apollo.MutationResult<ApplyPromotionToLaundryOrderMutation>;
export type ApplyPromotionToLaundryOrderMutationOptions = Apollo.BaseMutationOptions<ApplyPromotionToLaundryOrderMutation, ApplyPromotionToLaundryOrderMutationVariables>;
export const RemovePromotionFromLaundryOrderDocument = gql`
    mutation RemovePromotionFromLaundryOrder($laundryOrderId: ID!) {
  removePromotionFromLaundryOrder(laundryOrderId: $laundryOrderId) {
    ...AppliedPromotionDetail
  }
}
    ${AppliedPromotionDetailFragmentDoc}`;
export type RemovePromotionFromLaundryOrderMutationFn = Apollo.MutationFunction<RemovePromotionFromLaundryOrderMutation, RemovePromotionFromLaundryOrderMutationVariables>;

/**
 * __useRemovePromotionFromLaundryOrderMutation__
 *
 * To run a mutation, you first call `useRemovePromotionFromLaundryOrderMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRemovePromotionFromLaundryOrderMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [removePromotionFromLaundryOrderMutation, { data, loading, error }] = useRemovePromotionFromLaundryOrderMutation({
 *   variables: {
 *      laundryOrderId: // value for 'laundryOrderId'
 *   },
 * });
 */
export function useRemovePromotionFromLaundryOrderMutation(baseOptions?: Apollo.MutationHookOptions<RemovePromotionFromLaundryOrderMutation, RemovePromotionFromLaundryOrderMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RemovePromotionFromLaundryOrderMutation, RemovePromotionFromLaundryOrderMutationVariables>(RemovePromotionFromLaundryOrderDocument, options);
      }
export type RemovePromotionFromLaundryOrderMutationHookResult = ReturnType<typeof useRemovePromotionFromLaundryOrderMutation>;
export type RemovePromotionFromLaundryOrderMutationResult = Apollo.MutationResult<RemovePromotionFromLaundryOrderMutation>;
export type RemovePromotionFromLaundryOrderMutationOptions = Apollo.BaseMutationOptions<RemovePromotionFromLaundryOrderMutation, RemovePromotionFromLaundryOrderMutationVariables>;
export const CustomerPropertiesDocument = gql`
    query CustomerProperties($customerId: ID!, $paging: OffsetPaging, $filter: PropertyFilter) {
  customerProperties(customerId: $customerId, paging: $paging, filter: $filter) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      label
      addressLine1
    }
  }
}
    `;

/**
 * __useCustomerPropertiesQuery__
 *
 * To run a query within a React component, call `useCustomerPropertiesQuery` and pass it any options that fit your needs.
 * When your component renders, `useCustomerPropertiesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCustomerPropertiesQuery({
 *   variables: {
 *      customerId: // value for 'customerId'
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCustomerPropertiesQuery(baseOptions: Apollo.QueryHookOptions<CustomerPropertiesQuery, CustomerPropertiesQueryVariables> & ({ variables: CustomerPropertiesQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>(CustomerPropertiesDocument, options);
      }
export function useCustomerPropertiesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>(CustomerPropertiesDocument, options);
        }
// @ts-ignore
export function useCustomerPropertiesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>;
export function useCustomerPropertiesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>): Apollo.UseSuspenseQueryResult<CustomerPropertiesQuery | undefined, CustomerPropertiesQueryVariables>;
export function useCustomerPropertiesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>(CustomerPropertiesDocument, options);
        }
export type CustomerPropertiesQueryHookResult = ReturnType<typeof useCustomerPropertiesQuery>;
export type CustomerPropertiesLazyQueryHookResult = ReturnType<typeof useCustomerPropertiesLazyQuery>;
export type CustomerPropertiesSuspenseQueryHookResult = ReturnType<typeof useCustomerPropertiesSuspenseQuery>;
export type CustomerPropertiesQueryResult = Apollo.QueryResult<CustomerPropertiesQuery, CustomerPropertiesQueryVariables>;
export const CreatePropertyDocument = gql`
    mutation CreateProperty($customerId: ID!, $input: CreatePropertyInput!) {
  createProperty(customerId: $customerId, input: $input) {
    id
  }
}
    `;
export type CreatePropertyMutationFn = Apollo.MutationFunction<CreatePropertyMutation, CreatePropertyMutationVariables>;

/**
 * __useCreatePropertyMutation__
 *
 * To run a mutation, you first call `useCreatePropertyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreatePropertyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createPropertyMutation, { data, loading, error }] = useCreatePropertyMutation({
 *   variables: {
 *      customerId: // value for 'customerId'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreatePropertyMutation(baseOptions?: Apollo.MutationHookOptions<CreatePropertyMutation, CreatePropertyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreatePropertyMutation, CreatePropertyMutationVariables>(CreatePropertyDocument, options);
      }
export type CreatePropertyMutationHookResult = ReturnType<typeof useCreatePropertyMutation>;
export type CreatePropertyMutationResult = Apollo.MutationResult<CreatePropertyMutation>;
export type CreatePropertyMutationOptions = Apollo.BaseMutationOptions<CreatePropertyMutation, CreatePropertyMutationVariables>;
export const UpdatePropertyDocument = gql`
    mutation UpdateProperty($id: ID!, $input: UpdatePropertyInput!) {
  updateProperty(id: $id, input: $input) {
    id
  }
}
    `;
export type UpdatePropertyMutationFn = Apollo.MutationFunction<UpdatePropertyMutation, UpdatePropertyMutationVariables>;

/**
 * __useUpdatePropertyMutation__
 *
 * To run a mutation, you first call `useUpdatePropertyMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdatePropertyMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updatePropertyMutation, { data, loading, error }] = useUpdatePropertyMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdatePropertyMutation(baseOptions?: Apollo.MutationHookOptions<UpdatePropertyMutation, UpdatePropertyMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdatePropertyMutation, UpdatePropertyMutationVariables>(UpdatePropertyDocument, options);
      }
export type UpdatePropertyMutationHookResult = ReturnType<typeof useUpdatePropertyMutation>;
export type UpdatePropertyMutationResult = Apollo.MutationResult<UpdatePropertyMutation>;
export type UpdatePropertyMutationOptions = Apollo.BaseMutationOptions<UpdatePropertyMutation, UpdatePropertyMutationVariables>;
export const LaundryPeriodSummaryDocument = gql`
    query LaundryPeriodSummary($startDate: String!, $endDate: String!, $granularity: LaundryReportGranularity!) {
  laundryPeriodSummary(
    startDate: $startDate
    endDate: $endDate
    granularity: $granularity
  ) {
    totals {
      ...LaundryPeriodFiguresFields
    }
    buckets {
      startDate
      endDate
      invoiceCount
      grossMinorUnits
      feesMinorUnits
      subtotalMinorUnits
      discountMinorUnits
      netMinorUnits
      receivedMinorUnits
      refundedMinorUnits
      keptMinorUnits
      orderCount
      weightGrams
    }
  }
}
    ${LaundryPeriodFiguresFieldsFragmentDoc}`;

/**
 * __useLaundryPeriodSummaryQuery__
 *
 * To run a query within a React component, call `useLaundryPeriodSummaryQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryPeriodSummaryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryPeriodSummaryQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *      granularity: // value for 'granularity'
 *   },
 * });
 */
export function useLaundryPeriodSummaryQuery(baseOptions: Apollo.QueryHookOptions<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables> & ({ variables: LaundryPeriodSummaryQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>(LaundryPeriodSummaryDocument, options);
      }
export function useLaundryPeriodSummaryLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>(LaundryPeriodSummaryDocument, options);
        }
// @ts-ignore
export function useLaundryPeriodSummarySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>;
export function useLaundryPeriodSummarySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryPeriodSummaryQuery | undefined, LaundryPeriodSummaryQueryVariables>;
export function useLaundryPeriodSummarySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>(LaundryPeriodSummaryDocument, options);
        }
export type LaundryPeriodSummaryQueryHookResult = ReturnType<typeof useLaundryPeriodSummaryQuery>;
export type LaundryPeriodSummaryLazyQueryHookResult = ReturnType<typeof useLaundryPeriodSummaryLazyQuery>;
export type LaundryPeriodSummarySuspenseQueryHookResult = ReturnType<typeof useLaundryPeriodSummarySuspenseQuery>;
export type LaundryPeriodSummaryQueryResult = Apollo.QueryResult<LaundryPeriodSummaryQuery, LaundryPeriodSummaryQueryVariables>;
export const LaundryPaymentReportDocument = gql`
    query LaundryPaymentReport($startDate: String!, $endDate: String!) {
  laundryPaymentReport(startDate: $startDate, endDate: $endDate) {
    receivedMinorUnits
    refundedMinorUnits
    keptMinorUnits
    methods {
      method
      receivedMinorUnits
      refundedMinorUnits
      keptMinorUnits
    }
  }
}
    `;

/**
 * __useLaundryPaymentReportQuery__
 *
 * To run a query within a React component, call `useLaundryPaymentReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryPaymentReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryPaymentReportQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *   },
 * });
 */
export function useLaundryPaymentReportQuery(baseOptions: Apollo.QueryHookOptions<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables> & ({ variables: LaundryPaymentReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>(LaundryPaymentReportDocument, options);
      }
export function useLaundryPaymentReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>(LaundryPaymentReportDocument, options);
        }
// @ts-ignore
export function useLaundryPaymentReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>;
export function useLaundryPaymentReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryPaymentReportQuery | undefined, LaundryPaymentReportQueryVariables>;
export function useLaundryPaymentReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>(LaundryPaymentReportDocument, options);
        }
export type LaundryPaymentReportQueryHookResult = ReturnType<typeof useLaundryPaymentReportQuery>;
export type LaundryPaymentReportLazyQueryHookResult = ReturnType<typeof useLaundryPaymentReportLazyQuery>;
export type LaundryPaymentReportSuspenseQueryHookResult = ReturnType<typeof useLaundryPaymentReportSuspenseQuery>;
export type LaundryPaymentReportQueryResult = Apollo.QueryResult<LaundryPaymentReportQuery, LaundryPaymentReportQueryVariables>;
export const LaundryReceivablesReportDocument = gql`
    query LaundryReceivablesReport($startDate: String!, $endDate: String!) {
  laundryReceivablesReport(startDate: $startDate, endDate: $endDate) {
    outstandingMinorUnits
    creditMinorUnits
    statuses {
      paymentStatus
      invoiceCount
      netMinorUnits
      amountPaidMinorUnits
    }
  }
}
    `;

/**
 * __useLaundryReceivablesReportQuery__
 *
 * To run a query within a React component, call `useLaundryReceivablesReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryReceivablesReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryReceivablesReportQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *   },
 * });
 */
export function useLaundryReceivablesReportQuery(baseOptions: Apollo.QueryHookOptions<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables> & ({ variables: LaundryReceivablesReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>(LaundryReceivablesReportDocument, options);
      }
export function useLaundryReceivablesReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>(LaundryReceivablesReportDocument, options);
        }
// @ts-ignore
export function useLaundryReceivablesReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>;
export function useLaundryReceivablesReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryReceivablesReportQuery | undefined, LaundryReceivablesReportQueryVariables>;
export function useLaundryReceivablesReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>(LaundryReceivablesReportDocument, options);
        }
export type LaundryReceivablesReportQueryHookResult = ReturnType<typeof useLaundryReceivablesReportQuery>;
export type LaundryReceivablesReportLazyQueryHookResult = ReturnType<typeof useLaundryReceivablesReportLazyQuery>;
export type LaundryReceivablesReportSuspenseQueryHookResult = ReturnType<typeof useLaundryReceivablesReportSuspenseQuery>;
export type LaundryReceivablesReportQueryResult = Apollo.QueryResult<LaundryReceivablesReportQuery, LaundryReceivablesReportQueryVariables>;
export const LaundryServiceUsageReportDocument = gql`
    query LaundryServiceUsageReport($startDate: String!, $endDate: String!, $paging: OffsetPaging!) {
  laundryServiceUsageReport(
    startDate: $startDate
    endDate: $endDate
    paging: $paging
  ) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      kind
      itemId
      name
      orderCount
      weightGrams
      itemCount
      lineAmountMinorUnits
    }
  }
}
    `;

/**
 * __useLaundryServiceUsageReportQuery__
 *
 * To run a query within a React component, call `useLaundryServiceUsageReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryServiceUsageReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryServiceUsageReportQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *      paging: // value for 'paging'
 *   },
 * });
 */
export function useLaundryServiceUsageReportQuery(baseOptions: Apollo.QueryHookOptions<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables> & ({ variables: LaundryServiceUsageReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>(LaundryServiceUsageReportDocument, options);
      }
export function useLaundryServiceUsageReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>(LaundryServiceUsageReportDocument, options);
        }
// @ts-ignore
export function useLaundryServiceUsageReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>;
export function useLaundryServiceUsageReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryServiceUsageReportQuery | undefined, LaundryServiceUsageReportQueryVariables>;
export function useLaundryServiceUsageReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>(LaundryServiceUsageReportDocument, options);
        }
export type LaundryServiceUsageReportQueryHookResult = ReturnType<typeof useLaundryServiceUsageReportQuery>;
export type LaundryServiceUsageReportLazyQueryHookResult = ReturnType<typeof useLaundryServiceUsageReportLazyQuery>;
export type LaundryServiceUsageReportSuspenseQueryHookResult = ReturnType<typeof useLaundryServiceUsageReportSuspenseQuery>;
export type LaundryServiceUsageReportQueryResult = Apollo.QueryResult<LaundryServiceUsageReportQuery, LaundryServiceUsageReportQueryVariables>;
export const LaundryPromotionUsageReportDocument = gql`
    query LaundryPromotionUsageReport($startDate: String!, $endDate: String!, $paging: OffsetPaging!) {
  laundryPromotionUsageReport(
    startDate: $startDate
    endDate: $endDate
    paging: $paging
  ) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      promotionId
      name
      code
      invoiceCount
      customerCount
      discountMinorUnits
    }
  }
}
    `;

/**
 * __useLaundryPromotionUsageReportQuery__
 *
 * To run a query within a React component, call `useLaundryPromotionUsageReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryPromotionUsageReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryPromotionUsageReportQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *      paging: // value for 'paging'
 *   },
 * });
 */
export function useLaundryPromotionUsageReportQuery(baseOptions: Apollo.QueryHookOptions<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables> & ({ variables: LaundryPromotionUsageReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>(LaundryPromotionUsageReportDocument, options);
      }
export function useLaundryPromotionUsageReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>(LaundryPromotionUsageReportDocument, options);
        }
// @ts-ignore
export function useLaundryPromotionUsageReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>;
export function useLaundryPromotionUsageReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryPromotionUsageReportQuery | undefined, LaundryPromotionUsageReportQueryVariables>;
export function useLaundryPromotionUsageReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>(LaundryPromotionUsageReportDocument, options);
        }
export type LaundryPromotionUsageReportQueryHookResult = ReturnType<typeof useLaundryPromotionUsageReportQuery>;
export type LaundryPromotionUsageReportLazyQueryHookResult = ReturnType<typeof useLaundryPromotionUsageReportLazyQuery>;
export type LaundryPromotionUsageReportSuspenseQueryHookResult = ReturnType<typeof useLaundryPromotionUsageReportSuspenseQuery>;
export type LaundryPromotionUsageReportQueryResult = Apollo.QueryResult<LaundryPromotionUsageReportQuery, LaundryPromotionUsageReportQueryVariables>;
export const LaundryCustomerActivityDocument = gql`
    query LaundryCustomerActivity($startDate: String!, $endDate: String!) {
  laundryCustomerActivity(startDate: $startDate, endDate: $endDate) {
    customersWithOrdersCount
    customersWhoPaidCount
    createdOrderCount
  }
}
    `;

/**
 * __useLaundryCustomerActivityQuery__
 *
 * To run a query within a React component, call `useLaundryCustomerActivityQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryCustomerActivityQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryCustomerActivityQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *   },
 * });
 */
export function useLaundryCustomerActivityQuery(baseOptions: Apollo.QueryHookOptions<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables> & ({ variables: LaundryCustomerActivityQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>(LaundryCustomerActivityDocument, options);
      }
export function useLaundryCustomerActivityLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>(LaundryCustomerActivityDocument, options);
        }
// @ts-ignore
export function useLaundryCustomerActivitySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>;
export function useLaundryCustomerActivitySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryCustomerActivityQuery | undefined, LaundryCustomerActivityQueryVariables>;
export function useLaundryCustomerActivitySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>(LaundryCustomerActivityDocument, options);
        }
export type LaundryCustomerActivityQueryHookResult = ReturnType<typeof useLaundryCustomerActivityQuery>;
export type LaundryCustomerActivityLazyQueryHookResult = ReturnType<typeof useLaundryCustomerActivityLazyQuery>;
export type LaundryCustomerActivitySuspenseQueryHookResult = ReturnType<typeof useLaundryCustomerActivitySuspenseQuery>;
export type LaundryCustomerActivityQueryResult = Apollo.QueryResult<LaundryCustomerActivityQuery, LaundryCustomerActivityQueryVariables>;
export const LaundryCustomerRankingDocument = gql`
    query LaundryCustomerRanking($startDate: String!, $endDate: String!, $order: LaundryCustomerRankingOrder!, $paging: OffsetPaging!) {
  laundryCustomerRanking(
    startDate: $startDate
    endDate: $endDate
    order: $order
    paging: $paging
  ) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      customerId
      customerName
      receivedMinorUnits
      refundedMinorUnits
      keptMinorUnits
      orderCount
    }
  }
}
    `;

/**
 * __useLaundryCustomerRankingQuery__
 *
 * To run a query within a React component, call `useLaundryCustomerRankingQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryCustomerRankingQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryCustomerRankingQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *      order: // value for 'order'
 *      paging: // value for 'paging'
 *   },
 * });
 */
export function useLaundryCustomerRankingQuery(baseOptions: Apollo.QueryHookOptions<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables> & ({ variables: LaundryCustomerRankingQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>(LaundryCustomerRankingDocument, options);
      }
export function useLaundryCustomerRankingLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>(LaundryCustomerRankingDocument, options);
        }
// @ts-ignore
export function useLaundryCustomerRankingSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>;
export function useLaundryCustomerRankingSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryCustomerRankingQuery | undefined, LaundryCustomerRankingQueryVariables>;
export function useLaundryCustomerRankingSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>(LaundryCustomerRankingDocument, options);
        }
export type LaundryCustomerRankingQueryHookResult = ReturnType<typeof useLaundryCustomerRankingQuery>;
export type LaundryCustomerRankingLazyQueryHookResult = ReturnType<typeof useLaundryCustomerRankingLazyQuery>;
export type LaundryCustomerRankingSuspenseQueryHookResult = ReturnType<typeof useLaundryCustomerRankingSuspenseQuery>;
export type LaundryCustomerRankingQueryResult = Apollo.QueryResult<LaundryCustomerRankingQuery, LaundryCustomerRankingQueryVariables>;
export const LaundryDeliveryReportDocument = gql`
    query LaundryDeliveryReport($startDate: String!, $endDate: String!) {
  laundryDeliveryReport(startDate: $startDate, endDate: $endDate) {
    directions {
      direction
      requestedCount
      completedCount
      failedCount
      cancelledCount
      feesBilledMinorUnits
    }
  }
}
    `;

/**
 * __useLaundryDeliveryReportQuery__
 *
 * To run a query within a React component, call `useLaundryDeliveryReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useLaundryDeliveryReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useLaundryDeliveryReportQuery({
 *   variables: {
 *      startDate: // value for 'startDate'
 *      endDate: // value for 'endDate'
 *   },
 * });
 */
export function useLaundryDeliveryReportQuery(baseOptions: Apollo.QueryHookOptions<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables> & ({ variables: LaundryDeliveryReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>(LaundryDeliveryReportDocument, options);
      }
export function useLaundryDeliveryReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>(LaundryDeliveryReportDocument, options);
        }
// @ts-ignore
export function useLaundryDeliveryReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>;
export function useLaundryDeliveryReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>): Apollo.UseSuspenseQueryResult<LaundryDeliveryReportQuery | undefined, LaundryDeliveryReportQueryVariables>;
export function useLaundryDeliveryReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>(LaundryDeliveryReportDocument, options);
        }
export type LaundryDeliveryReportQueryHookResult = ReturnType<typeof useLaundryDeliveryReportQuery>;
export type LaundryDeliveryReportLazyQueryHookResult = ReturnType<typeof useLaundryDeliveryReportLazyQuery>;
export type LaundryDeliveryReportSuspenseQueryHookResult = ReturnType<typeof useLaundryDeliveryReportSuspenseQuery>;
export type LaundryDeliveryReportQueryResult = Apollo.QueryResult<LaundryDeliveryReportQuery, LaundryDeliveryReportQueryVariables>;
export const ServicesDocument = gql`
    query Services($paging: OffsetPaging, $filter: ServiceFilter, $sorting: [ServiceSort!]) {
  services(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      name
      durationMinutes
      active
      activePricing {
        priceMinorUnits
      }
    }
  }
}
    `;

/**
 * __useServicesQuery__
 *
 * To run a query within a React component, call `useServicesQuery` and pass it any options that fit your needs.
 * When your component renders, `useServicesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useServicesQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useServicesQuery(baseOptions?: Apollo.QueryHookOptions<ServicesQuery, ServicesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ServicesQuery, ServicesQueryVariables>(ServicesDocument, options);
      }
export function useServicesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ServicesQuery, ServicesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ServicesQuery, ServicesQueryVariables>(ServicesDocument, options);
        }
// @ts-ignore
export function useServicesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ServicesQuery, ServicesQueryVariables>): Apollo.UseSuspenseQueryResult<ServicesQuery, ServicesQueryVariables>;
export function useServicesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ServicesQuery, ServicesQueryVariables>): Apollo.UseSuspenseQueryResult<ServicesQuery | undefined, ServicesQueryVariables>;
export function useServicesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ServicesQuery, ServicesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ServicesQuery, ServicesQueryVariables>(ServicesDocument, options);
        }
export type ServicesQueryHookResult = ReturnType<typeof useServicesQuery>;
export type ServicesLazyQueryHookResult = ReturnType<typeof useServicesLazyQuery>;
export type ServicesSuspenseQueryHookResult = ReturnType<typeof useServicesSuspenseQuery>;
export type ServicesQueryResult = Apollo.QueryResult<ServicesQuery, ServicesQueryVariables>;
export const ServiceDocument = gql`
    query Service($id: ID!) {
  service(id: $id) {
    id
    name
    description
    durationMinutes
    active
    activePricing {
      id
      priceMinorUnits
    }
  }
}
    `;

/**
 * __useServiceQuery__
 *
 * To run a query within a React component, call `useServiceQuery` and pass it any options that fit your needs.
 * When your component renders, `useServiceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useServiceQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useServiceQuery(baseOptions: Apollo.QueryHookOptions<ServiceQuery, ServiceQueryVariables> & ({ variables: ServiceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ServiceQuery, ServiceQueryVariables>(ServiceDocument, options);
      }
export function useServiceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ServiceQuery, ServiceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ServiceQuery, ServiceQueryVariables>(ServiceDocument, options);
        }
// @ts-ignore
export function useServiceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ServiceQuery, ServiceQueryVariables>): Apollo.UseSuspenseQueryResult<ServiceQuery, ServiceQueryVariables>;
export function useServiceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ServiceQuery, ServiceQueryVariables>): Apollo.UseSuspenseQueryResult<ServiceQuery | undefined, ServiceQueryVariables>;
export function useServiceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ServiceQuery, ServiceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ServiceQuery, ServiceQueryVariables>(ServiceDocument, options);
        }
export type ServiceQueryHookResult = ReturnType<typeof useServiceQuery>;
export type ServiceLazyQueryHookResult = ReturnType<typeof useServiceLazyQuery>;
export type ServiceSuspenseQueryHookResult = ReturnType<typeof useServiceSuspenseQuery>;
export type ServiceQueryResult = Apollo.QueryResult<ServiceQuery, ServiceQueryVariables>;
export const CreateServiceDocument = gql`
    mutation CreateService($input: CreateServiceInput!) {
  createService(input: $input) {
    id
  }
}
    `;
export type CreateServiceMutationFn = Apollo.MutationFunction<CreateServiceMutation, CreateServiceMutationVariables>;

/**
 * __useCreateServiceMutation__
 *
 * To run a mutation, you first call `useCreateServiceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateServiceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createServiceMutation, { data, loading, error }] = useCreateServiceMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateServiceMutation(baseOptions?: Apollo.MutationHookOptions<CreateServiceMutation, CreateServiceMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateServiceMutation, CreateServiceMutationVariables>(CreateServiceDocument, options);
      }
export type CreateServiceMutationHookResult = ReturnType<typeof useCreateServiceMutation>;
export type CreateServiceMutationResult = Apollo.MutationResult<CreateServiceMutation>;
export type CreateServiceMutationOptions = Apollo.BaseMutationOptions<CreateServiceMutation, CreateServiceMutationVariables>;
export const UpdateServiceDocument = gql`
    mutation UpdateService($id: ID!, $input: UpdateServiceInput!) {
  updateService(id: $id, input: $input) {
    id
  }
}
    `;
export type UpdateServiceMutationFn = Apollo.MutationFunction<UpdateServiceMutation, UpdateServiceMutationVariables>;

/**
 * __useUpdateServiceMutation__
 *
 * To run a mutation, you first call `useUpdateServiceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateServiceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateServiceMutation, { data, loading, error }] = useUpdateServiceMutation({
 *   variables: {
 *      id: // value for 'id'
 *      input: // value for 'input'
 *   },
 * });
 */
export function useUpdateServiceMutation(baseOptions?: Apollo.MutationHookOptions<UpdateServiceMutation, UpdateServiceMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateServiceMutation, UpdateServiceMutationVariables>(UpdateServiceDocument, options);
      }
export type UpdateServiceMutationHookResult = ReturnType<typeof useUpdateServiceMutation>;
export type UpdateServiceMutationResult = Apollo.MutationResult<UpdateServiceMutation>;
export type UpdateServiceMutationOptions = Apollo.BaseMutationOptions<UpdateServiceMutation, UpdateServiceMutationVariables>;
export const CreatePricingRuleDocument = gql`
    mutation CreatePricingRule($input: CreatePricingRuleInput!) {
  createPricingRule(input: $input) {
    id
    priceMinorUnits
  }
}
    `;
export type CreatePricingRuleMutationFn = Apollo.MutationFunction<CreatePricingRuleMutation, CreatePricingRuleMutationVariables>;

/**
 * __useCreatePricingRuleMutation__
 *
 * To run a mutation, you first call `useCreatePricingRuleMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreatePricingRuleMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createPricingRuleMutation, { data, loading, error }] = useCreatePricingRuleMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreatePricingRuleMutation(baseOptions?: Apollo.MutationHookOptions<CreatePricingRuleMutation, CreatePricingRuleMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreatePricingRuleMutation, CreatePricingRuleMutationVariables>(CreatePricingRuleDocument, options);
      }
export type CreatePricingRuleMutationHookResult = ReturnType<typeof useCreatePricingRuleMutation>;
export type CreatePricingRuleMutationResult = Apollo.MutationResult<CreatePricingRuleMutation>;
export type CreatePricingRuleMutationOptions = Apollo.BaseMutationOptions<CreatePricingRuleMutation, CreatePricingRuleMutationVariables>;
export const TeamsDocument = gql`
    query Teams($paging: OffsetPaging, $filter: TeamFilter, $sorting: [TeamSort!]) {
  teams(paging: $paging, filter: $filter, sorting: $sorting) {
    totalCount
    pageInfo {
      hasNextPage
      hasPreviousPage
    }
    nodes {
      id
      name
      cleaners(paging: { limit: 100 }) {
        nodes {
          id
        }
        pageInfo {
          hasNextPage
        }
      }
    }
  }
}
    `;

/**
 * __useTeamsQuery__
 *
 * To run a query within a React component, call `useTeamsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTeamsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTeamsQuery({
 *   variables: {
 *      paging: // value for 'paging'
 *      filter: // value for 'filter'
 *      sorting: // value for 'sorting'
 *   },
 * });
 */
export function useTeamsQuery(baseOptions?: Apollo.QueryHookOptions<TeamsQuery, TeamsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TeamsQuery, TeamsQueryVariables>(TeamsDocument, options);
      }
export function useTeamsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TeamsQuery, TeamsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TeamsQuery, TeamsQueryVariables>(TeamsDocument, options);
        }
// @ts-ignore
export function useTeamsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TeamsQuery, TeamsQueryVariables>): Apollo.UseSuspenseQueryResult<TeamsQuery, TeamsQueryVariables>;
export function useTeamsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TeamsQuery, TeamsQueryVariables>): Apollo.UseSuspenseQueryResult<TeamsQuery | undefined, TeamsQueryVariables>;
export function useTeamsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TeamsQuery, TeamsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TeamsQuery, TeamsQueryVariables>(TeamsDocument, options);
        }
export type TeamsQueryHookResult = ReturnType<typeof useTeamsQuery>;
export type TeamsLazyQueryHookResult = ReturnType<typeof useTeamsLazyQuery>;
export type TeamsSuspenseQueryHookResult = ReturnType<typeof useTeamsSuspenseQuery>;
export type TeamsQueryResult = Apollo.QueryResult<TeamsQuery, TeamsQueryVariables>;
export const TeamDocument = gql`
    query Team($id: ID!) {
  team(id: $id) {
    id
    name
    cleaners(paging: { limit: 100 }) {
      nodes {
        id
        fullName
        phone
        email
      }
      pageInfo {
        hasNextPage
      }
    }
  }
}
    `;

/**
 * __useTeamQuery__
 *
 * To run a query within a React component, call `useTeamQuery` and pass it any options that fit your needs.
 * When your component renders, `useTeamQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTeamQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useTeamQuery(baseOptions: Apollo.QueryHookOptions<TeamQuery, TeamQueryVariables> & ({ variables: TeamQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TeamQuery, TeamQueryVariables>(TeamDocument, options);
      }
export function useTeamLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TeamQuery, TeamQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TeamQuery, TeamQueryVariables>(TeamDocument, options);
        }
// @ts-ignore
export function useTeamSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TeamQuery, TeamQueryVariables>): Apollo.UseSuspenseQueryResult<TeamQuery, TeamQueryVariables>;
export function useTeamSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TeamQuery, TeamQueryVariables>): Apollo.UseSuspenseQueryResult<TeamQuery | undefined, TeamQueryVariables>;
export function useTeamSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TeamQuery, TeamQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TeamQuery, TeamQueryVariables>(TeamDocument, options);
        }
export type TeamQueryHookResult = ReturnType<typeof useTeamQuery>;
export type TeamLazyQueryHookResult = ReturnType<typeof useTeamLazyQuery>;
export type TeamSuspenseQueryHookResult = ReturnType<typeof useTeamSuspenseQuery>;
export type TeamQueryResult = Apollo.QueryResult<TeamQuery, TeamQueryVariables>;
export const CreateTeamDocument = gql`
    mutation CreateTeam($input: CreateTeamInput!) {
  createTeam(input: $input) {
    id
  }
}
    `;
export type CreateTeamMutationFn = Apollo.MutationFunction<CreateTeamMutation, CreateTeamMutationVariables>;

/**
 * __useCreateTeamMutation__
 *
 * To run a mutation, you first call `useCreateTeamMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateTeamMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createTeamMutation, { data, loading, error }] = useCreateTeamMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateTeamMutation(baseOptions?: Apollo.MutationHookOptions<CreateTeamMutation, CreateTeamMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateTeamMutation, CreateTeamMutationVariables>(CreateTeamDocument, options);
      }
export type CreateTeamMutationHookResult = ReturnType<typeof useCreateTeamMutation>;
export type CreateTeamMutationResult = Apollo.MutationResult<CreateTeamMutation>;
export type CreateTeamMutationOptions = Apollo.BaseMutationOptions<CreateTeamMutation, CreateTeamMutationVariables>;