import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative, resolve, sep } from 'path';

// Customer History & Loyalty spec §4.5: dependencies run one way, so no
// other module imports loyalty. A source scan in the
// `payments.no-laundry-import.spec.ts` style over every folder of
// `src/modules` except loyalty itself, so a module added later (promotions,
// #40) is covered with no edit here.
const MODULES_ROOT = join(__dirname, '../..');
const LOYALTY_ROOT = join(__dirname, '..');
const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*|jest\.(?:mock|requireActual)\s*\(\s*)['"]([^'"]+)['"]/g;

function loyaltyImports(file: string, source: string): string[] {
  return [...source.matchAll(SPECIFIER)]
    .map((match) => match[1])
    .filter((specifier) => {
      if (specifier.startsWith('.')) {
        const target = resolve(dirname(file), specifier);
        return target === LOYALTY_ROOT || target.startsWith(LOYALTY_ROOT + sep);
      }
      return /(^|\/)modules\/loyalty(\/|$)/.test(specifier);
    });
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return path.endsWith('.ts') ? [path] : [];
  });
}

describe('no other module imports loyalty (spec §4.5)', () => {
  const modules = readdirSync(MODULES_ROOT).filter(
    (name) => join(MODULES_ROOT, name) !== LOYALTY_ROOT,
  );

  it('the loyalty module exists, and the scan covers every module the spec names', () => {
    expect(existsSync(join(LOYALTY_ROOT, 'loyalty.module.ts'))).toBe(true);
    expect(modules).toEqual(
      expect.arrayContaining([
        'billing',
        'customers',
        'laundry',
        'logistics',
        'payments',
        'promotions',
      ]),
    );
  });

  it.each(modules)('modules/%s imports nothing from loyalty', (name) => {
    const files = sourceFiles(join(MODULES_ROOT, name));
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((file) =>
      loyaltyImports(file, readFileSync(file, 'utf8')).map(
        (specifier) => `${relative(MODULES_ROOT, file)}: ${specifier}`,
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('detects a planted loyalty import (guard self-check)', () => {
    const probe = join(MODULES_ROOT, 'payments/application/services/probe.ts');
    expect(
      loyaltyImports(
        probe,
        `import { X } from '../../../loyalty/domain/loyalty-figures';
import { Y } from 'src/modules/loyalty/loyalty.module';
import { Z } from '../../../billing/domain/invoice';`,
      ),
    ).toEqual([
      '../../../loyalty/domain/loyalty-figures',
      'src/modules/loyalty/loyalty.module',
    ]);
  });
});
