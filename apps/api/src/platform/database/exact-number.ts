// Postgres sums of integers are `bigint` or `numeric` and arrive as text. A
// figure is returned exactly or not at all: past `Number.MAX_SAFE_INTEGER` a
// number would be silently rounded (Laundry reporting spec §4.2 rule 4).
const INTEGER_TEXT = /^-?\d+$/;

export function addExact(a: number, b: number, label: string): number {
  return assertSafeInteger(a + b, label, `${a} + ${b}`);
}

export function toExactNumber(value: string, label: string): number {
  // `Number` alone would accept '', ' ', '1.5' and '0x10'.
  if (!INTEGER_TEXT.test(value)) {
    throw new RangeError(`${label} is not an integer: '${value}'`);
  }
  return assertSafeInteger(Number(value), label, value);
}

function assertSafeInteger(
  result: number,
  label: string,
  source: string,
): number {
  if (!Number.isSafeInteger(result)) {
    throw new RangeError(`${label} is not a safe integer: ${source}`);
  }
  return result;
}
