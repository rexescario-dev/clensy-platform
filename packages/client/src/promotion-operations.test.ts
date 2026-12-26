import { print, visit, type DocumentNode } from 'graphql';
import { describe, expect, it } from 'vitest';
import {
  ApplyPromotionToLaundryOrderDocument,
  CreatePromotionDocument,
  DeactivatePromotionDocument,
  LaundryOrderAppliedPromotionDocument,
  PromotionDocument,
  PromotionsDocument,
  ReactivatePromotionDocument,
  RemovePromotionFromLaundryOrderDocument,
  SelectablePromotionsForLaundryOrderDocument,
  UpdatePromotionDocument,
} from './generated/graphql';

// #40 Laundry Promotions (spec §4.9, §4.12): the client documents for the
// ten new root operations.

function fieldNames(document: DocumentNode): string[] {
  const found: string[] = [];
  visit(document, {
    Field(node) {
      found.push(node.name.value);
    },
  });
  return found;
}

function rootFields(document: DocumentNode): string[] {
  const found: string[] = [];
  for (const definition of document.definitions) {
    if (definition.kind !== 'OperationDefinition') continue;
    for (const selection of definition.selectionSet.selections) {
      if (selection.kind === 'Field') found.push(selection.name.value);
    }
  }
  return found;
}

describe('promotion operations', () => {
  it('names one root operation per document', () => {
    expect(rootFields(PromotionsDocument)).toEqual(['promotions']);
    expect(rootFields(PromotionDocument)).toEqual(['promotion']);
    expect(rootFields(CreatePromotionDocument)).toEqual(['createPromotion']);
    expect(rootFields(UpdatePromotionDocument)).toEqual(['updatePromotion']);
    expect(rootFields(DeactivatePromotionDocument)).toEqual(['deactivatePromotion']);
    expect(rootFields(ReactivatePromotionDocument)).toEqual(['reactivatePromotion']);
    expect(rootFields(SelectablePromotionsForLaundryOrderDocument)).toEqual(['selectablePromotionsForLaundryOrder']);
    expect(rootFields(LaundryOrderAppliedPromotionDocument)).toEqual(['laundryOrderAppliedPromotion']);
    expect(rootFields(ApplyPromotionToLaundryOrderDocument)).toEqual(['applyPromotionToLaundryOrder']);
    expect(rootFields(RemovePromotionFromLaundryOrderDocument)).toEqual(['removePromotionFromLaundryOrder']);
  });

  // The page shows the derived state and the uses ("3 / 50") on each row.
  it('reads the derived state and the counts on the list', () => {
    const fields = fieldNames(PromotionsDocument);
    expect(fields).toEqual(expect.arrayContaining(['totalCount', 'derivedState', 'redemptionCount', 'usageLimit']));
    expect(print(PromotionsDocument)).toContain('promotions(paging: $paging, filter: $filter, sorting: $sorting)');
  });

  it('reads the snapshot on the applied promotion', () => {
    expect(fieldNames(LaundryOrderAppliedPromotionDocument)).toEqual(
      expect.arrayContaining(['name', 'code', 'discountType', 'discountValue', 'discountMinorUnits', 'discountBaseMinorUnits']),
    );
  });
});
