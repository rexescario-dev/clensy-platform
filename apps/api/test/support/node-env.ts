// Shared by the #262 auth unit specs (TokenService, JwtStrategy): the
// NODE_ENV values each missing-secret case runs under, and a helper that
// sets one for the duration of a test and then restores the original.

export const NODE_ENV_CASES: ReadonlyArray<
  readonly [label: string, nodeEnv: string | undefined]
> = [
  ['test', 'test'],
  ['development', 'development'],
  ['production', 'production'],
  ['unset', undefined],
];

// Restoring an originally-unset NODE_ENV deletes the key: assigning
// `undefined` to a `process.env` key stores the string 'undefined'.
export async function withNodeEnv(
  nodeEnv: string | undefined,
  run: () => Promise<void>,
): Promise<void> {
  const original = process.env.NODE_ENV;
  setNodeEnv(nodeEnv);
  try {
    await run();
  } finally {
    setNodeEnv(original);
  }
}

function setNodeEnv(value: string | undefined): void {
  if (value === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = value;
  }
}
