// Root-operation inventory shared by #90's metadata guard
// (`root-operation-authorization.e2e-spec.ts`) and #92's two-tenant release
// gate (one inventory source). Every root (operation, field) must be
// classified here; a new field fails both suites until someone decides its
// class.
export type RootClass = 'AUTHENTICATED' | 'PUBLIC' | 'TENANT';

// PUBLIC: RFC §4.2 (only login/logout). AUTHENTICATED: any role
// (Admin Foundation §4.9). TENANT: tenant business and tenant staff
// administration — 38 queries and 55 mutations. Keys sorted (lint).
export const ROOT_OPERATION_CLASSIFICATION: Readonly<
  Record<string, RootClass>
> = {
  'Mutation.applyPromotionToLaundryOrder': 'TENANT',
  'Mutation.assignCleanerToTeam': 'TENANT',
  'Mutation.assignLaundryLogisticsStaff': 'TENANT',
  'Mutation.assignTeamToJob': 'TENANT',
  'Mutation.cancelLaundryLogisticsLeg': 'TENANT',
  'Mutation.cancelLaundryOrder': 'TENANT',
  'Mutation.changeLaundryLogisticsFee': 'TENANT',
  'Mutation.completeChecklistItem': 'TENANT',
  'Mutation.completeJob': 'TENANT',
  'Mutation.completeLaundryLogisticsLeg': 'TENANT',
  'Mutation.completeLaundryOrder': 'TENANT',
  'Mutation.createAddOn': 'TENANT',
  'Mutation.createAdmin': 'TENANT',
  'Mutation.createBooking': 'TENANT',
  'Mutation.createCleaner': 'TENANT',
  'Mutation.createCustomer': 'TENANT',
  'Mutation.createJobFromBooking': 'TENANT',
  'Mutation.createLaundryReturnDeliveryLeg': 'TENANT',
  'Mutation.createPricingRule': 'TENANT',
  'Mutation.createPromotion': 'TENANT',
  'Mutation.createProperty': 'TENANT',
  'Mutation.createService': 'TENANT',
  'Mutation.createTeam': 'TENANT',
  'Mutation.deactivatePromotion': 'TENANT',
  'Mutation.disableAdmin': 'TENANT',
  'Mutation.failLaundryLogisticsLeg': 'TENANT',
  'Mutation.generateInvoiceFromOrder': 'TENANT',
  'Mutation.login': 'PUBLIC',
  'Mutation.logout': 'PUBLIC',
  'Mutation.markLaundryOrderAwaitingDelivery': 'TENANT',
  'Mutation.markLaundryOrderAwaitingPayment': 'TENANT',
  'Mutation.markLaundryOrderAwaitingPickup': 'TENANT',
  'Mutation.markLaundryOrderDamaged': 'TENANT',
  'Mutation.markLaundryOrderLost': 'TENANT',
  'Mutation.markLaundryOrderPaid': 'TENANT',
  'Mutation.markLaundryOrderReady': 'TENANT',
  'Mutation.priceLaundryOrder': 'TENANT',
  'Mutation.reactivatePromotion': 'TENANT',
  'Mutation.receiveLaundryOrder': 'TENANT',
  'Mutation.recordInvoicePayment': 'TENANT',
  'Mutation.refundInvoicePayment': 'TENANT',
  'Mutation.refundLaundryOrder': 'TENANT',
  'Mutation.rejectLaundryOrder': 'TENANT',
  'Mutation.removeBooking': 'TENANT',
  'Mutation.removePromotionFromLaundryOrder': 'TENANT',
  'Mutation.scheduleLaundryLogisticsLeg': 'TENANT',
  'Mutation.startLaundryLogisticsLeg': 'TENANT',
  'Mutation.startLaundryProcessing': 'TENANT',
  'Mutation.updateAddOn': 'TENANT',
  'Mutation.updateBooking': 'TENANT',
  'Mutation.updateCleaner': 'TENANT',
  'Mutation.updateCustomer': 'TENANT',
  'Mutation.updatePromotion': 'TENANT',
  'Mutation.updateProperty': 'TENANT',
  'Mutation.updateService': 'TENANT',
  'Mutation.voidInvoice': 'TENANT',
  'Mutation.weighLaundryOrder': 'TENANT',
  'Query.activePricing': 'TENANT',
  'Query.addOns': 'TENANT',
  'Query.admins': 'TENANT',
  'Query.assignableLaundryLogisticsStaff': 'TENANT',
  'Query.booking': 'TENANT',
  'Query.bookings': 'TENANT',
  'Query.cleaner': 'TENANT',
  'Query.cleaners': 'TENANT',
  'Query.currentAdmin': 'AUTHENTICATED',
  'Query.customer': 'TENANT',
  'Query.customerBalance': 'TENANT',
  'Query.customerLoyalty': 'TENANT',
  'Query.customerProperties': 'TENANT',
  'Query.customers': 'TENANT',
  'Query.invoice': 'TENANT',
  'Query.invoices': 'TENANT',
  'Query.job': 'TENANT',
  'Query.jobs': 'TENANT',
  'Query.laundryCustomerActivity': 'TENANT',
  'Query.laundryCustomerRanking': 'TENANT',
  'Query.laundryDeliveryReport': 'TENANT',
  'Query.laundryLogistics': 'TENANT',
  'Query.laundryOrder': 'TENANT',
  'Query.laundryOrderAppliedPromotion': 'TENANT',
  'Query.laundryOrders': 'TENANT',
  'Query.laundryPaymentReport': 'TENANT',
  'Query.laundryPeriodSummary': 'TENANT',
  'Query.laundryPromotionUsageReport': 'TENANT',
  'Query.laundryReceivablesReport': 'TENANT',
  'Query.laundryServiceUsageReport': 'TENANT',
  'Query.previewLaundryOrderPrice': 'TENANT',
  'Query.promotion': 'TENANT',
  'Query.promotions': 'TENANT',
  'Query.property': 'TENANT',
  'Query.selectablePromotionsForLaundryOrder': 'TENANT',
  'Query.service': 'TENANT',
  'Query.services': 'TENANT',
  'Query.team': 'TENANT',
  'Query.teams': 'TENANT',
};

export function rootOperationKey(operation: string, field: string): string {
  return `${operation}.${field}`;
}

export function tenantRootOperationKeys(): string[] {
  return Object.entries(ROOT_OPERATION_CLASSIFICATION)
    .filter(([, rootClass]) => rootClass === 'TENANT')
    .map(([key]) => key)
    .sort();
}
