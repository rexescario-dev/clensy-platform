// What an invoice line bills (Amendment #42 to #38, invoices spec §11.1
// item 1). `ORDER_LINE`: copied from a `LaundryOrderLine`. `COLLECTION_FEE`
// / `RETURN_DELIVERY_FEE`: copied from the order's logistics leg fee (Laundry
// Logistics spec §4.8). Declaration order is the `Invoice.lines` default sort
// order (Postgres sorts an enum by declaration).
export enum InvoiceLineKind {
  ORDER_LINE = 'ORDER_LINE',
  COLLECTION_FEE = 'COLLECTION_FEE',
  RETURN_DELIVERY_FEE = 'RETURN_DELIVERY_FEE',
}
