// Plain reference the logistics core takes in place of any laundry type
// (plan decision b). Laundry builds it from its locked order row.
export type LogisticsOrderRef = {
  id: string;
  tenantId: string;
  customerId: string;
};
