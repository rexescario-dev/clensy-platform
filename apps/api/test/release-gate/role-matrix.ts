import { Role } from '../../src/platform/auth/domain/role';

// #92 pinned role matrix (plan decision 6). The independent oracle for
// operation-level RBAC: transcribed from the Accepted specs, with OWNER
// read as TENANT_OWNER (RFC §4.3) and SUPER_ADMIN never allowed (RFC §4.2).
// Phase 2 compares it with live @Roles(); change it only when an Accepted
// authorization spec changes. Specs live in docs/superpowers/specs/.
export interface RoleMatrixEntry {
  allowed: readonly Role[];
  source: string;
}

export const TENANT_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.FINANCE,
  Role.ANALYST,
];

export const ALL_ROLES: readonly Role[] = [...TENANT_ROLES, Role.SUPER_ADMIN];

const {
  ANALYST,
  CUSTOMER_SUPPORT,
  FINANCE,
  OPS_MANAGER,
  SCHEDULER,
  TENANT_OWNER,
} = Role;
const RFC = 'RFC 2026-09-23 §4.3 (OWNER→TENANT_OWNER)';

const STAFF_ADMIN: RoleMatrixEntry = {
  allowed: [TENANT_OWNER],
  source: `Admin Foundation §4.5 "Staff account management"; ${RFC} staff lifecycle`,
};
const CUSTOMER_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, CUSTOMER_SUPPORT],
  source: `Customers & Properties §4.3 "Create / update customer"; ${RFC}`,
};
const PROPERTY_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, CUSTOMER_SUPPORT],
  source: `Customers & Properties §4.3 "Create / update property"; ${RFC}`,
};
const CUSTOMER_VIEW: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT, ANALYST],
  source: `Customers & Properties §4.3 "View customer / property"; ${RFC}`,
};
const CUSTOMER_FIGURES_VIEW: RoleMatrixEntry = {
  allowed: CUSTOMER_VIEW.allowed,
  source: `Customer History & Loyalty §4.6 "the five roles that can already open a customer" (#41, M3 Accepted 2026-12-24); ${RFC}`,
};
const SERVICE_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER],
  source: `Catalog §4.3 "Create / update service"; ${RFC}`,
};
const ADD_ON_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER],
  source: `Catalog §4.3 "Create / update add-on"; ${RFC}`,
};
const PRICING_RULE_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER],
  source: `Catalog §4.3 "Create pricing rule"; Laundry Catalog Foundation §4.5 (unchanged); ${RFC}`,
};
const CATALOG_VIEW: RoleMatrixEntry = {
  allowed: [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ],
  source: `Catalog §4.3 "View service / add-on / active pricing"; ${RFC}`,
};
const CLEANER_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER],
  source: `Cleaners & Teams §4.3 "Create / update cleaner"; ${RFC}`,
};
const TEAM_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER],
  source: `Cleaners & Teams §4.3 "Create team / assign cleaner to team"; ${RFC}`,
};
const WORKFORCE_VIEW: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER, ANALYST],
  source: `Cleaners & Teams §4.3 "View cleaner / team"; ${RFC}`,
};
const BOOKING_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT],
  source: `Bookings §4.3 "Create / update / cancel / delete booking" (GraphQL); ${RFC}`,
};
const BOOKING_VIEW: RoleMatrixEntry = {
  allowed: [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ],
  source: `Bookings §4.3 "View booking" (GraphQL); ${RFC}`,
};
const JOB_CREATE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT],
  source: `Jobs & Checklists §4.3 "Create job from booking"; ${RFC}`,
};
const JOB_ASSIGN: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER],
  source: `Jobs & Checklists §4.3 "Assign team to job"; ${RFC}`,
};
const JOB_EXECUTE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER],
  source: `Jobs & Checklists §4.3 "Complete checklist item / complete job"; ${RFC}`,
};
const JOB_VIEW: RoleMatrixEntry = {
  allowed: [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ],
  source: `Jobs & Checklists §4.3 "View job"; ${RFC}`,
};
const LAUNDRY_VIEW: RoleMatrixEntry = {
  allowed: [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ],
  source: `Laundry Orders & Lifecycle §4.4 (reads use VIEW_ROLES, M3 Accepted 2026-09-06); ${RFC}`,
};
const laundryVerb = (
  verb: string,
  allowed: readonly Role[],
): RoleMatrixEntry => ({
  allowed,
  source: `Laundry Orders & Lifecycle §4.4 verb table "${verb}" (M3 Accepted 2026-09-06); ${RFC}`,
});
const INVOICE_GENERATE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, FINANCE],
  source: `Laundry Invoices §4.7/§4.8 "FINANCE or OWNER"; ${RFC}`,
};
const INVOICE_VIEW: RoleMatrixEntry = {
  allowed: [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ],
  source: `Laundry Invoices §4.7 "VIEW roles"; ${RFC}`,
};
const PAYMENT_RECORD: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, FINANCE, CUSTOMER_SUPPORT],
  source: `Laundry Invoice Payments §4.7 "recordInvoicePayment" (#39); ${RFC}`,
};
const PAYMENT_REFUND: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, FINANCE],
  source: `Laundry Invoice Payments §4.7 "refundInvoicePayment" (#39); ${RFC}`,
};
const INVOICE_VOID: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, FINANCE],
  source: `Invoice Voiding §4.7 "voidInvoice" (#222); ${RFC}`,
};
// Laundry Logistics §4.9 roles table (#42, M3 Accepted 2026-12-11).
const logisticsOperation = (
  operation: string,
  allowed: readonly Role[],
): RoleMatrixEntry => ({
  allowed,
  source: `Laundry Logistics §4.9 roles table "${operation}" (#42); ${RFC}`,
});
const LOGISTICS_OPERATE = [TENANT_OWNER, OPS_MANAGER, SCHEDULER];
// Laundry Promotions §4.9 operations-and-roles table (#40, M3 Accepted
// 2026-12-26): management by TENANT_OWNER and OPS_MANAGER; apply, remove
// and the selection list by the apply roles; the reads by all six.
const promotionOperation = (
  operation: string,
  allowed: readonly Role[],
): RoleMatrixEntry => ({
  allowed,
  source: `Laundry Promotions §4.9 roles table "${operation}" (#40); ${RFC}`,
});
const PROMOTION_MANAGE = [TENANT_OWNER, OPS_MANAGER];
const PROMOTION_APPLY = [TENANT_OWNER, OPS_MANAGER, SCHEDULER, FINANCE];
const PROMOTION_VIEW = [
  TENANT_OWNER,
  OPS_MANAGER,
  SCHEDULER,
  CUSTOMER_SUPPORT,
  FINANCE,
  ANALYST,
];
const REPORT_VIEW: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, FINANCE, ANALYST],
  source: `Laundry Reporting §4.9 "the four of D4, for every query" (#43, M3 Accepted 2026-12-29); ${RFC}`,
};
const REST_BOOKING_WRITE: RoleMatrixEntry = {
  allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT],
  source:
    'REST: Booking tenant isolation plan #85 (Accepted) — BookingController per-route @Roles(...WRITE_ROLES); RFC §4.5 (REST is a tenant surface); #91 slice decision 1',
};
const REST_BOOKING_VIEW: RoleMatrixEntry = {
  allowed: [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ],
  source:
    'REST: Booking tenant isolation plan #85 (Accepted) — BookingController per-route @Roles(...VIEW_ROLES); RFC §4.5; #91 slice decision 1',
};

// Keys sorted (lint). 93 GraphQL + 5 REST = 98.
export const ROLE_MATRIX: Readonly<Record<string, RoleMatrixEntry>> = {
  'DELETE /bookings/:id': REST_BOOKING_WRITE,
  'GET /bookings': REST_BOOKING_VIEW,
  'GET /bookings/:id': REST_BOOKING_VIEW,
  'Mutation.applyPromotionToLaundryOrder': promotionOperation(
    'applyPromotionToLaundryOrder',
    PROMOTION_APPLY,
  ),
  'Mutation.assignCleanerToTeam': TEAM_WRITE,
  'Mutation.assignLaundryLogisticsStaff': logisticsOperation(
    'assignLaundryLogisticsStaff',
    LOGISTICS_OPERATE,
  ),
  'Mutation.assignTeamToJob': JOB_ASSIGN,
  'Mutation.cancelLaundryLogisticsLeg': logisticsOperation(
    'cancelLaundryLogisticsLeg',
    LOGISTICS_OPERATE,
  ),
  'Mutation.cancelLaundryOrder': laundryVerb('cancelLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
    CUSTOMER_SUPPORT,
  ]),
  'Mutation.changeLaundryLogisticsFee': logisticsOperation(
    'changeLaundryLogisticsFee',
    [TENANT_OWNER, OPS_MANAGER, FINANCE],
  ),
  'Mutation.completeChecklistItem': JOB_EXECUTE,
  'Mutation.completeJob': JOB_EXECUTE,
  'Mutation.completeLaundryLogisticsLeg': logisticsOperation(
    'completeLaundryLogisticsLeg',
    [TENANT_OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT],
  ),
  'Mutation.completeLaundryOrder': laundryVerb('completeLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
  ]),
  'Mutation.createAddOn': ADD_ON_WRITE,
  'Mutation.createAdmin': STAFF_ADMIN,
  'Mutation.createBooking': BOOKING_WRITE,
  'Mutation.createCleaner': CLEANER_WRITE,
  'Mutation.createCustomer': CUSTOMER_WRITE,
  'Mutation.createJobFromBooking': JOB_CREATE,
  'Mutation.createLaundryReturnDeliveryLeg': logisticsOperation(
    'createLaundryReturnDeliveryLeg',
    LOGISTICS_OPERATE,
  ),
  'Mutation.createPricingRule': PRICING_RULE_WRITE,
  'Mutation.createPromotion': promotionOperation(
    'createPromotion',
    PROMOTION_MANAGE,
  ),
  'Mutation.createProperty': PROPERTY_WRITE,
  'Mutation.createService': SERVICE_WRITE,
  'Mutation.createTeam': TEAM_WRITE,
  'Mutation.deactivatePromotion': promotionOperation(
    'deactivatePromotion',
    PROMOTION_MANAGE,
  ),
  'Mutation.disableAdmin': STAFF_ADMIN,
  'Mutation.failLaundryLogisticsLeg': logisticsOperation(
    'failLaundryLogisticsLeg',
    LOGISTICS_OPERATE,
  ),
  'Mutation.generateInvoiceFromOrder': INVOICE_GENERATE,
  'Mutation.markLaundryOrderAwaitingDelivery': laundryVerb(
    'markLaundryOrderAwaitingDelivery',
    [TENANT_OWNER, OPS_MANAGER, SCHEDULER],
  ),
  'Mutation.markLaundryOrderAwaitingPayment': laundryVerb(
    'markLaundryOrderAwaitingPayment',
    [TENANT_OWNER, OPS_MANAGER, FINANCE, CUSTOMER_SUPPORT],
  ),
  'Mutation.markLaundryOrderAwaitingPickup': laundryVerb(
    'markLaundryOrderAwaitingPickup',
    [TENANT_OWNER, OPS_MANAGER, SCHEDULER],
  ),
  'Mutation.markLaundryOrderDamaged': laundryVerb('markLaundryOrderDamaged', [
    TENANT_OWNER,
    OPS_MANAGER,
  ]),
  'Mutation.markLaundryOrderLost': laundryVerb('markLaundryOrderLost', [
    TENANT_OWNER,
    OPS_MANAGER,
  ]),
  'Mutation.markLaundryOrderPaid': laundryVerb('markLaundryOrderPaid', [
    TENANT_OWNER,
    OPS_MANAGER,
    FINANCE,
    CUSTOMER_SUPPORT,
  ]),
  'Mutation.markLaundryOrderReady': laundryVerb('markLaundryOrderReady', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
  ]),
  'Mutation.priceLaundryOrder': laundryVerb('priceLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
  ]),
  'Mutation.reactivatePromotion': promotionOperation(
    'reactivatePromotion',
    PROMOTION_MANAGE,
  ),
  'Mutation.receiveLaundryOrder': laundryVerb('receiveLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
  ]),
  'Mutation.recordInvoicePayment': PAYMENT_RECORD,
  'Mutation.refundInvoicePayment': PAYMENT_REFUND,
  'Mutation.refundLaundryOrder': laundryVerb('refundLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
    FINANCE,
  ]),
  'Mutation.rejectLaundryOrder': laundryVerb('rejectLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
  ]),
  'Mutation.removeBooking': BOOKING_WRITE,
  'Mutation.removePromotionFromLaundryOrder': promotionOperation(
    'removePromotionFromLaundryOrder',
    PROMOTION_APPLY,
  ),
  'Mutation.scheduleLaundryLogisticsLeg': logisticsOperation(
    'scheduleLaundryLogisticsLeg',
    LOGISTICS_OPERATE,
  ),
  'Mutation.startLaundryLogisticsLeg': logisticsOperation(
    'startLaundryLogisticsLeg',
    LOGISTICS_OPERATE,
  ),
  'Mutation.startLaundryProcessing': laundryVerb('startLaundryProcessing', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
  ]),
  'Mutation.updateAddOn': ADD_ON_WRITE,
  'Mutation.updateBooking': BOOKING_WRITE,
  'Mutation.updateCleaner': CLEANER_WRITE,
  'Mutation.updateCustomer': CUSTOMER_WRITE,
  'Mutation.updatePromotion': promotionOperation(
    'updatePromotion',
    PROMOTION_MANAGE,
  ),
  'Mutation.updateProperty': PROPERTY_WRITE,
  'Mutation.updateService': SERVICE_WRITE,
  'Mutation.voidInvoice': INVOICE_VOID,
  'Mutation.weighLaundryOrder': laundryVerb('weighLaundryOrder', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
  ]),
  'PATCH /bookings/:id': REST_BOOKING_WRITE,
  'POST /bookings': REST_BOOKING_WRITE,
  'Query.activePricing': CATALOG_VIEW,
  'Query.addOns': CATALOG_VIEW,
  'Query.admins': STAFF_ADMIN,
  'Query.assignableLaundryLogisticsStaff': logisticsOperation(
    'assignableLaundryLogisticsStaff',
    LOGISTICS_OPERATE,
  ),
  'Query.booking': BOOKING_VIEW,
  'Query.bookings': BOOKING_VIEW,
  'Query.cleaner': WORKFORCE_VIEW,
  'Query.cleaners': WORKFORCE_VIEW,
  'Query.customer': CUSTOMER_VIEW,
  'Query.customerBalance': CUSTOMER_FIGURES_VIEW,
  'Query.customerLoyalty': CUSTOMER_FIGURES_VIEW,
  'Query.customerProperties': CUSTOMER_VIEW,
  'Query.customers': CUSTOMER_VIEW,
  'Query.invoice': INVOICE_VIEW,
  'Query.invoices': INVOICE_VIEW,
  'Query.job': JOB_VIEW,
  'Query.jobs': JOB_VIEW,
  'Query.laundryCustomerActivity': REPORT_VIEW,
  'Query.laundryCustomerRanking': REPORT_VIEW,
  'Query.laundryDeliveryReport': REPORT_VIEW,
  'Query.laundryLogistics': logisticsOperation('laundryLogistics', [
    TENANT_OWNER,
    OPS_MANAGER,
    SCHEDULER,
    CUSTOMER_SUPPORT,
    FINANCE,
    ANALYST,
  ]),
  'Query.laundryOrder': LAUNDRY_VIEW,
  'Query.laundryOrderAppliedPromotion': promotionOperation(
    'laundryOrderAppliedPromotion',
    PROMOTION_VIEW,
  ),
  'Query.laundryOrders': LAUNDRY_VIEW,
  'Query.laundryPaymentReport': REPORT_VIEW,
  'Query.laundryPeriodSummary': REPORT_VIEW,
  'Query.laundryPromotionUsageReport': REPORT_VIEW,
  'Query.laundryReceivablesReport': REPORT_VIEW,
  'Query.laundryServiceUsageReport': REPORT_VIEW,
  'Query.previewLaundryOrderPrice': {
    allowed: [TENANT_OWNER, OPS_MANAGER, SCHEDULER],
    source: `Laundry Orders & Lifecycle Amendment #164 §8.4.5 "Authorization matches priceLaundryOrder" (M3 Accepted 2026-10-10); ${RFC}`,
  },
  'Query.promotion': promotionOperation('promotion', PROMOTION_VIEW),
  'Query.promotions': promotionOperation('promotions', PROMOTION_VIEW),
  'Query.property': CUSTOMER_VIEW,
  'Query.selectablePromotionsForLaundryOrder': promotionOperation(
    'selectablePromotionsForLaundryOrder',
    PROMOTION_APPLY,
  ),
  'Query.service': CATALOG_VIEW,
  'Query.services': CATALOG_VIEW,
  'Query.team': WORKFORCE_VIEW,
  'Query.teams': WORKFORCE_VIEW,
};
