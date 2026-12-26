import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative, resolve, sep } from 'path';

// G1, module graph guard (Laundry Promotions spec §4.12; plan P1). A static
// source scan, in the `logistics.module-graph.spec.ts` style (the helpers
// below are that spec's):
//
// - the promotions core (`promotions-core.module.ts` and every file it
//   reaches through relative imports) imports nothing from
//   `modules/{laundry,billing,catalog}`, so billing can import it (Task 8);
// - no file under `modules/promotions` uses `forwardRef`;
// - the `@Module` edges of P1 hold: Billing→Core (Task 8, for
//   `AppliedDiscountReader`) and Promotions→{Core, Laundry, Billing,
//   Catalog};
// - billing reaches promotions only through that edge: its files import
//   from `modules/promotions` nothing but the core module and the reader;
// - nothing imports `PromotionsModule` but `AppModule`, and laundry,
//   logistics, payments, customers and catalog import nothing from
//   promotions (plan "SHALL NOT"), so the graph stays acyclic.
const MODULES_ROOT = join(__dirname, '../..');
const SRC_ROOT = join(MODULES_ROOT, '..');
const PROMOTIONS_ROOT = join(MODULES_ROOT, 'promotions');
const CORE_MODULE = join(PROMOTIONS_ROOT, 'promotions-core.module.ts');
const DISCOUNT_READER = join(
  PROMOTIONS_ROOT,
  'application/services/applied-discount-reader.ts',
);
// The only promotions files billing may import (the Billing→Core edge).
const BILLING_MAY_IMPORT = [CORE_MODULE, DISCOUNT_READER];
const PROMOTIONS_MODULE = join(PROMOTIONS_ROOT, 'promotions.module.ts');
const LAUNDRY_MODULE = join(MODULES_ROOT, 'laundry/laundry.module.ts');
const BILLING_MODULE = join(MODULES_ROOT, 'billing/billing.module.ts');
const CATALOG_MODULE = join(MODULES_ROOT, 'catalog/catalog.module.ts');
const AUDIT_MODULE = join(SRC_ROOT, 'platform/audit/audit.module.ts');
const APP_MODULE = join(SRC_ROOT, 'app/app.module.ts');
const FORBIDDEN_FOR_CORE = ['laundry', 'billing', 'catalog'].map((name) =>
  join(MODULES_ROOT, name),
);
const MAY_NOT_IMPORT_PROMOTIONS = [
  'laundry',
  'logistics',
  'payments',
  'customers',
  'catalog',
];

const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

// The file an identifier is imported from, resolved to an absolute path.
function importedFrom(file: string, identifier: string): string | null {
  const source = readFileSync(file, 'utf8');
  const pattern = new RegExp(
    `import\\s*\\{[^}]*\\b${identifier}\\b[^}]*\\}\\s*from\\s*['"]([^'"]+)['"]`,
  );
  const specifier = pattern.exec(source)?.[1];
  if (specifier === undefined || !specifier.startsWith('.')) return null;
  return resolveRelative(file, specifier);
}

function isUnder(file: string, root: string): boolean {
  return file === root || file.startsWith(root + sep);
}

// The identifiers listed in the `imports: [...]` array of the file's
// `@Module({...})` decorator (bracket-balanced, comments stripped).
function moduleImports(file: string): string[] {
  const source = stripComments(readFileSync(file, 'utf8'));
  const decorator = source.indexOf('@Module(');
  if (decorator < 0) throw new Error(`${file} has no @Module decorator`);
  const start = source.indexOf('imports:', decorator);
  if (start < 0) return [];
  const open = source.indexOf('[', start);
  let depth = 0;
  let end = open;
  for (; end < source.length; end++) {
    if (source[end] === '[' || source[end] === '(' || source[end] === '{') {
      depth++;
    } else if (
      source[end] === ']' ||
      source[end] === ')' ||
      source[end] === '}'
    ) {
      depth--;
      if (depth === 0) break;
    }
  }
  // Top-level entries only: `TypeOrmModule.forFeature([...])` yields
  // `TypeOrmModule`.
  const body = source.slice(open + 1, end);
  const entries: string[] = [];
  let current = '';
  depth = 0;
  for (const ch of body) {
    if ('[({'.includes(ch)) depth++;
    if ('])}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) {
      entries.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  entries.push(current);
  return entries
    .map((entry) => /^\s*([A-Za-z_$][\w$]*)/.exec(entry)?.[1])
    .filter((name): name is string => name !== undefined);
}

// Every source file reachable from `entry` through relative imports.
function reachable(entry: string): Set<string> {
  const seen = new Set<string>([entry]);
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.shift()!;
    for (const specifier of specifiers(file)) {
      if (!specifier.startsWith('.')) continue;
      const target = resolveRelative(file, specifier);
      if (target !== null && !seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }
  return seen;
}

function resolveRelative(from: string, specifier: string): string | null {
  const base = resolve(dirname(from), specifier);
  for (const candidate of [`${base}.ts`, join(base, 'index.ts')]) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

function specifiers(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(SPECIFIER)].map((m) => m[1]);
}

// Comments are not code: a comment may name `forwardRef` to say it is absent.
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

describe('promotions module graph (G1; spec §4.12, plan P1)', () => {
  it('the promotions core reaches nothing under modules/{laundry,billing,catalog}', () => {
    const files = reachable(CORE_MODULE);
    expect(files.size).toBeGreaterThan(1);
    const offenders = [...files]
      .filter((file) => FORBIDDEN_FOR_CORE.some((root) => isUnder(file, root)))
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('Core imports none of Laundry, Billing, Catalog or PromotionsModule', () => {
    const imports = moduleImports(CORE_MODULE);
    expect(imports).toContain('TypeOrmModule');
    for (const forbidden of [
      'LaundryModule',
      'BillingModule',
      'CatalogModule',
      'PromotionsModule',
    ]) {
      expect(imports).not.toContain(forbidden);
    }
  });

  it('no file under modules/promotions uses forwardRef', () => {
    const offenders = sourceFiles(PROMOTIONS_ROOT)
      .filter((file) => file !== __filename)
      .filter((file) =>
        /\bforwardRef\b/.test(stripComments(readFileSync(file, 'utf8'))),
      )
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('Billing→Core: BillingModule imports PromotionsCoreModule, not PromotionsModule', () => {
    expect(moduleImports(BILLING_MODULE)).toContain('PromotionsCoreModule');
    expect(importedFrom(BILLING_MODULE, 'PromotionsCoreModule')).toBe(
      CORE_MODULE,
    );
    expect(moduleImports(BILLING_MODULE)).not.toContain('PromotionsModule');
  });

  it('modules/billing imports from modules/promotions only the core module and AppliedDiscountReader', () => {
    const billingRoot = join(MODULES_ROOT, 'billing');
    const targets = sourceFiles(billingRoot).flatMap((file) =>
      specifiers(file).flatMap((specifier) => {
        if (/(^|\/)modules\/promotions(\/|$)/.test(specifier)) {
          return [`${relative(SRC_ROOT, file)} -> ${specifier}`];
        }
        if (!specifier.startsWith('.')) return [];
        const raw = resolve(dirname(file), specifier);
        if (!isUnder(raw, PROMOTIONS_ROOT)) return [];
        const target = resolveRelative(file, specifier);
        return target !== null && BILLING_MAY_IMPORT.includes(target)
          ? []
          : [`${relative(SRC_ROOT, file)} -> ${specifier}`];
      }),
    );
    expect(targets).toEqual([]);
    // The edge is in use: the service and the module both reach it.
    expect(
      importedFrom(
        join(billingRoot, 'application/services/invoices.service.ts'),
        'AppliedDiscountReader',
      ),
    ).toBe(DISCOUNT_READER);
  });

  it('Promotions→{Core, Laundry, Billing, Catalog}: PromotionsModule imports the four modules and AuditModule', () => {
    const imports = moduleImports(PROMOTIONS_MODULE);
    expect(imports).toEqual(
      expect.arrayContaining([
        'PromotionsCoreModule',
        'LaundryModule',
        'BillingModule',
        'CatalogModule',
        'AuditModule',
      ]),
    );
    expect(importedFrom(PROMOTIONS_MODULE, 'PromotionsCoreModule')).toBe(
      CORE_MODULE,
    );
    expect(importedFrom(PROMOTIONS_MODULE, 'LaundryModule')).toBe(
      LAUNDRY_MODULE,
    );
    expect(importedFrom(PROMOTIONS_MODULE, 'BillingModule')).toBe(
      BILLING_MODULE,
    );
    expect(importedFrom(PROMOTIONS_MODULE, 'CatalogModule')).toBe(
      CATALOG_MODULE,
    );
    expect(importedFrom(PROMOTIONS_MODULE, 'AuditModule')).toBe(AUDIT_MODULE);
  });

  it('no cycle back into PromotionsModule: Laundry, Billing, Catalog and Core do not import it', () => {
    for (const file of [
      LAUNDRY_MODULE,
      BILLING_MODULE,
      CATALOG_MODULE,
      CORE_MODULE,
    ]) {
      expect(moduleImports(file)).not.toContain('PromotionsModule');
      expect(readFileSync(file, 'utf8')).not.toMatch(/promotions\.module'/);
    }
  });

  it.each(MAY_NOT_IMPORT_PROMOTIONS)(
    'modules/%s imports nothing from modules/promotions',
    (name) => {
      const offenders = sourceFiles(join(MODULES_ROOT, name))
        .filter((file) =>
          specifiers(file).some((specifier) => {
            if (specifier.startsWith('.')) {
              return isUnder(
                resolve(dirname(file), specifier),
                PROMOTIONS_ROOT,
              );
            }
            return /(^|\/)modules\/promotions(\/|$)/.test(specifier);
          }),
        )
        .map((file) => relative(SRC_ROOT, file));
      expect(offenders).toEqual([]);
    },
  );

  it('AppModule imports PromotionsModule, and not PromotionsCoreModule directly', () => {
    expect(moduleImports(APP_MODULE)).toContain('PromotionsModule');
    expect(importedFrom(APP_MODULE, 'PromotionsModule')).toBe(
      PROMOTIONS_MODULE,
    );
    expect(moduleImports(APP_MODULE)).not.toContain('PromotionsCoreModule');
    expect(readFileSync(APP_MODULE, 'utf8')).not.toMatch(
      /promotions-core\.module/,
    );
  });
});
