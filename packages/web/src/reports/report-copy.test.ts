import { describe, expect, it } from 'vitest';
import { reports } from '../i18n/messages/en/reports';

function texts(node: unknown): string[] {
  return typeof node === 'string' ? [node] : Object.values(node as object).flatMap(texts);
}

// #43 spec §4.2 rule 5 and §4.11: billed and received are never both called
// "revenue", and no figure is just a "total".
describe('reports copy', () => {
  it('never says revenue, and labels nothing "Total"', () => {
    const copy = texts(reports);
    expect(copy.length).toBeGreaterThan(50);
    expect(copy.filter((text) => /revenue/i.test(text) || /^total$/i.test(text))).toEqual([]);
  });
});
