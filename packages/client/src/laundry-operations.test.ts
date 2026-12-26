import { print, visit, type DocumentNode } from 'graphql';
import { describe, expect, it } from 'vitest';
import {
  AssignLaundryLogisticsStaffDocument,
  AssignableLaundryLogisticsStaffDocument,
  CancelLaundryLogisticsLegDocument,
  ChangeLaundryLogisticsFeeDocument,
  CompleteLaundryLogisticsLegDocument,
  CreateLaundryReturnDeliveryLegDocument,
  FailLaundryLogisticsLegDocument,
  InvoiceDetailFragmentDoc,
  InvoiceForOrderDocument,
  LaundryLogisticsDocument,
  ScheduleLaundryLogisticsLegDocument,
  StartLaundryLogisticsLegDocument,
  LaundryOrderDocument,
  LaundryOrdersDocument,
  PreviewLaundryOrderPriceDocument,
} from './generated/graphql';

// Every field name selected anywhere in a document, fragments included.
function fieldNames(document: DocumentNode): string[] {
  const found: string[] = [];
  visit(document, {
    Field(node) {
      found.push(node.name.value);
    },
  });
  return found;
}

// The arguments of every `lines` field in a document, printed.
function linesArguments(document: DocumentNode): string[] {
  const found: string[] = [];
  visit(document, {
    Field(node) {
      if (node.name.value === 'lines') {
        found.push((node.arguments ?? []).map((argument) => print(argument)).join(', '));
      }
    },
  });
  return found;
}

// The field names selected directly under every `name` field in a document.
function selectionsUnder(document: DocumentNode, name: string): string[][] {
  const found: string[][] = [];
  visit(document, {
    Field(node) {
      if (node.name.value === name) {
        found.push(
          (node.selectionSet?.selections ?? []).map((selection) =>
            selection.kind === 'Field' ? selection.name.value : selection.kind,
          ),
        );
      }
    },
  });
  return found;
}

describe('laundry operations', () => {
  // A laundry order is one base service plus its add-ons. The server's
  // nested default page is 20 and its maximum is PLATFORM_PAGE_MAX (100),
  // so the order page asks for 100 and warns past that (#156).
  it('requests up to 100 lines on the order detail query', () => {
    expect(linesArguments(LaundryOrderDocument)).toEqual(['paging: { limit: 100 }']);
  });

  // #159 (Amendment #164 §8.4.2): the frozen catalog name on every priced line.
  it('selects the frozen description on every priced line', () => {
    const snapshots = selectionsUnder(LaundryOrderDocument, 'pricingSnapshot');
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toContain('description');
  });

  // #159 (Amendment #164 §8.4.5): the estimate is a read, with every field a
  // line shows.
  it('previews price as a query with every estimate field', () => {
    const operations = PreviewLaundryOrderPriceDocument.definitions.filter(
      (definition) => definition.kind === 'OperationDefinition',
    );
    expect(operations.map((operation) => operation.operation)).toEqual(['query']);
    expect(selectionsUnder(PreviewLaundryOrderPriceDocument, 'previewLaundryOrderPrice')).toEqual([
      ['estimatedTotalMinorUnits', 'lines'],
    ]);
    expect(selectionsUnder(PreviewLaundryOrderPriceDocument, 'lines')).toEqual([
      [
        'serviceId',
        'addOnId',
        'description',
        'unit',
        'quantity',
        'rateMinorUnits',
        'amountMinorUnits',
        'minimumChargeMinorUnits',
        'minimumChargeApplied',
      ],
    ]);
  });

  // #165: the order page's Activity section shows when the order last
  // changed. Only the detail fragment needs it; the list payload is unchanged.
  it('selects updatedAt on the order detail, not on the list', () => {
    const detail = LaundryOrderDocument.definitions.find(
      (definition) => definition.kind === 'FragmentDefinition' && definition.name.value === 'LaundryOrderDetail',
    );
    expect(detail?.kind === 'FragmentDefinition' ? detail.selectionSet.selections.map(print) : []).toContain(
      'updatedAt',
    );
    expect(fieldNames(LaundryOrdersDocument)).not.toContain('updatedAt');
  });

  // #166: the order page's Invoice card shows terms. #39 adds
  // amountPaidMinorUnits for the payments panel. #222: an order has one
  // ACTIVE invoice (uq_invoice_active_laundry_order) and any number of void
  // ones, so the query reads up to 100, newest first, with the void fields
  // and the replacement link; the page selects the active one by status.
  it('requests the invoice card fields for the order invoices', () => {
    expect(selectionsUnder(InvoiceForOrderDocument, 'nodes')).toEqual([
      [
        'id',
        'invoiceNumber',
        'totalMinorUnits',
        'amountPaidMinorUnits',
        'amountDueMinorUnits',
        'paymentStatus',
        'paymentTerms',
        'issueDate',
        'voidedAt',
        'voidedByStaffId',
        'voidReason',
        'replacesInvoiceId',
        'discountMinorUnits',
        'discountDescription',
      ],
    ]);
    expect(selectionsUnder(InvoiceForOrderDocument, 'pageInfo')).toEqual([['hasNextPage']]);
    const printed = print(InvoiceForOrderDocument);
    expect(printed).toContain('paging: { limit: 100 }');
    expect(printed).toContain(
      'sorting: [{ field: issueDate, direction: DESC }, { field: createdAt, direction: DESC }]',
    );
  });

  // #42 §4.13: the intake method on the order, the fee line kind on invoices.
  it('selects intakeMethod on the order row and detail', () => {
    expect(fieldNames(LaundryOrderDocument)).toContain('intakeMethod');
    expect(fieldNames(LaundryOrdersDocument)).toContain('intakeMethod');
  });

  // #40 §4.8, §4.12: the invoice views show the discount row with its
  // description, so the detail fragment carries both new invoice fields.
  it('selects the promotion discount fields on the invoice detail', () => {
    const detail = InvoiceDetailFragmentDoc.definitions.find(
      (definition) => definition.kind === 'FragmentDefinition' && definition.name.value === 'InvoiceDetail',
    );
    const selected = detail?.kind === 'FragmentDefinition' ? detail.selectionSet.selections.map(print) : [];
    expect(selected).toEqual(expect.arrayContaining(['discountMinorUnits', 'discountDescription', 'appliedPromotionId']));
  });

  it('selects kind on every invoice line', () => {
    expect(selectionsUnder(InvoiceDetailFragmentDoc, 'nodes')[0]).toContain('kind');
  });

  // #42 §4.9: legs read with their history, staff shown with isActive.
  it('reads logistics legs with events, sequence and the acting staff', () => {
    const printed = print(LaundryLogisticsDocument);
    expect(printed).toContain('laundryLogistics(laundryOrderId: $laundryOrderId)');
    expect(selectionsUnder(LaundryLogisticsDocument, 'events')[0]).toContain('sequence');
    expect(selectionsUnder(LaundryLogisticsDocument, 'actorStaff')).toEqual([['id', 'email', 'isActive']]);
    expect(selectionsUnder(AssignableLaundryLogisticsStaffDocument, 'assignableLaundryLogisticsStaff')).toEqual([
      ['id', 'email'],
    ]);
  });

  it('returns the leg fragment from every logistics mutation', () => {
    const documents = [
      CreateLaundryReturnDeliveryLegDocument,
      ScheduleLaundryLogisticsLegDocument,
      AssignLaundryLogisticsStaffDocument,
      StartLaundryLogisticsLegDocument,
      FailLaundryLogisticsLegDocument,
      CompleteLaundryLogisticsLegDocument,
      CancelLaundryLogisticsLegDocument,
      ChangeLaundryLogisticsFeeDocument,
    ];
    for (const document of documents) {
      expect(print(document)).toContain('...LaundryLogisticsLeg');
      expect(print(document)).toContain('fragment LaundryLogisticsLeg on LaundryLogistics');
    }
  });
});
