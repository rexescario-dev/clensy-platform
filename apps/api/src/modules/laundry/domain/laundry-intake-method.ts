// How the laundry reaches the shop (Amendment #42, lifecycle spec §10.1
// item 7). `DROP_OFF`: the customer brings it in and the order starts at
// `RECEIVED`. `COLLECTION`: staff collect it and the order starts at
// `AWAITING_COLLECTION`. Set at intake and never changed. Independent of
// `LaundryFulfillmentType`, which is how finished laundry goes back.
export enum LaundryIntakeMethod {
  DROP_OFF = 'DROP_OFF',
  COLLECTION = 'COLLECTION',
}
