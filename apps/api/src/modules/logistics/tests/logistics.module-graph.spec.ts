import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative, resolve, sep } from 'path';

// Module graph guard (Laundry Logistics spec §4.1; #42 plan decision a).
// A static source scan, in the `payments.no-laundry-import.spec.ts` style:
//
// - the logistics core (`logistics-core.module.ts` and every file it reaches
//   through relative imports) imports nothing from `modules/laundry` or
//   `modules/billing`, so laundry and billing can both import it;
// - no file under `modules/{laundry,billing,logistics}` uses `forwardRef`;
// - the `@Module` edges that exist at this point hold: Core→{Audit,
//   Customers, Admins}, Laundry→Core, Billing→Core and Logistics→{Core,
//   Laundry, Billing}; `AppModule` imports `LogisticsModule` and reaches
//   the core only through `LaundryModule`, `BillingModule` and
//   `LogisticsModule`;
// - neither `LaundryModule` nor `BillingModule` imports `LogisticsModule`
//   (that edge would close a cycle).
const MODULES_ROOT = join(__dirname, '../..');
const SRC_ROOT = join(MODULES_ROOT, '..');
const CORE_MODULE = join(MODULES_ROOT, 'logistics/logistics-core.module.ts');
const LAUNDRY_MODULE = join(MODULES_ROOT, 'laundry/laundry.module.ts');
const BILLING_MODULE = join(MODULES_ROOT, 'billing/billing.module.ts');
const LOGISTICS_MODULE = join(MODULES_ROOT, 'logistics/logistics.module.ts');
const ADMINS_MODULE = join(MODULES_ROOT, 'admins/admins.module.ts');
const AUDIT_MODULE = join(SRC_ROOT, 'platform/audit/audit.module.ts');
const APP_MODULE = join(SRC_ROOT, 'app/app.module.ts');
const FORBIDDEN_FOR_CORE = ['laundry', 'billing'].map((name) =>
  join(MODULES_ROOT, name),
);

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

describe('logistics module graph (spec §4.1, plan decision a)', () => {
  it('the logistics core reaches nothing under modules/laundry or modules/billing', () => {
    const files = reachable(CORE_MODULE);
    expect(files.size).toBeGreaterThan(1);
    const offenders = [...files]
      .filter((file) => FORBIDDEN_FOR_CORE.some((root) => isUnder(file, root)))
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('no file under modules/{laundry,billing,logistics} uses forwardRef', () => {
    const offenders = ['laundry', 'billing', 'logistics']
      .flatMap((name) => sourceFiles(join(MODULES_ROOT, name)))
      .filter((file) => file !== __filename)
      .filter((file) =>
        /\bforwardRef\b/.test(stripComments(readFileSync(file, 'utf8'))),
      )
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('Core imports AuditModule, CustomersModule and AdminsModule, and nothing from laundry or billing', () => {
    const imports = moduleImports(CORE_MODULE);
    expect(imports).toEqual(
      expect.arrayContaining([
        'AuditModule',
        'CustomersModule',
        'AdminsModule',
      ]),
    );
    expect(importedFrom(CORE_MODULE, 'AuditModule')).toBe(
      join(SRC_ROOT, 'platform/audit/audit.module.ts'),
    );
    expect(importedFrom(CORE_MODULE, 'CustomersModule')).toBe(
      join(MODULES_ROOT, 'customers/customers.module.ts'),
    );
    expect(importedFrom(CORE_MODULE, 'AdminsModule')).toBe(
      join(MODULES_ROOT, 'admins/admins.module.ts'),
    );
    expect(imports).not.toContain('LaundryModule');
    expect(imports).not.toContain('BillingModule');
  });

  it('Laundry→Core: LaundryModule imports LogisticsCoreModule', () => {
    expect(moduleImports(LAUNDRY_MODULE)).toContain('LogisticsCoreModule');
    expect(importedFrom(LAUNDRY_MODULE, 'LogisticsCoreModule')).toBe(
      CORE_MODULE,
    );
  });

  it('Billing→Core: BillingModule imports LogisticsCoreModule, not LogisticsModule', () => {
    expect(moduleImports(BILLING_MODULE)).toContain('LogisticsCoreModule');
    expect(importedFrom(BILLING_MODULE, 'LogisticsCoreModule')).toBe(
      CORE_MODULE,
    );
    expect(moduleImports(BILLING_MODULE)).not.toContain('LogisticsModule');
  });

  it('Logistics→{Core, Laundry, Billing}: LogisticsModule imports the three modules', () => {
    const imports = moduleImports(LOGISTICS_MODULE);
    expect(imports).toEqual(
      expect.arrayContaining([
        'LogisticsCoreModule',
        'LaundryModule',
        'BillingModule',
        'AdminsModule',
        'AuditModule',
      ]),
    );
    expect(importedFrom(LOGISTICS_MODULE, 'LogisticsCoreModule')).toBe(
      CORE_MODULE,
    );
    expect(importedFrom(LOGISTICS_MODULE, 'LaundryModule')).toBe(
      LAUNDRY_MODULE,
    );
    expect(importedFrom(LOGISTICS_MODULE, 'BillingModule')).toBe(
      BILLING_MODULE,
    );
  });

  it('no cycle back into LogisticsModule: Laundry, Billing and Core do not import it', () => {
    for (const file of [LAUNDRY_MODULE, BILLING_MODULE, CORE_MODULE]) {
      expect(moduleImports(file)).not.toContain('LogisticsModule');
      expect(readFileSync(file, 'utf8')).not.toMatch(/logistics\.module'/);
    }
  });

  // Review M12: the core imports AdminsModule and AuditModule, so an edge
  // from either back into laundry, billing or logistics would close a cycle.
  // The core-reach test above sees laundry and billing files only; this one
  // covers the module metadata and the logistics module files too.
  it.each([
    ['AdminsModule', ADMINS_MODULE],
    ['AuditModule', AUDIT_MODULE],
  ])(
    'no cycle back into the logistics graph: %s imports none of Laundry, Billing, Logistics or LogisticsCore',
    (_name, file) => {
      const imports = moduleImports(file);
      for (const forbidden of [
        'LaundryModule',
        'BillingModule',
        'LogisticsModule',
        'LogisticsCoreModule',
      ]) {
        expect(imports).not.toContain(forbidden);
      }
      const offenders = [...reachable(file)]
        .filter((reached) =>
          ['laundry', 'billing', 'logistics'].some((name) =>
            isUnder(reached, join(MODULES_ROOT, name)),
          ),
        )
        .map((reached) => relative(SRC_ROOT, reached));
      expect(offenders).toEqual([]);
    },
  );

  it('AppModule imports LogisticsModule', () => {
    expect(moduleImports(APP_MODULE)).toContain('LogisticsModule');
    expect(importedFrom(APP_MODULE, 'LogisticsModule')).toBe(LOGISTICS_MODULE);
  });

  it('AppModule does not import LogisticsCoreModule directly', () => {
    expect(moduleImports(APP_MODULE)).not.toContain('LogisticsCoreModule');
    expect(readFileSync(APP_MODULE, 'utf8')).not.toMatch(
      /logistics-core\.module/,
    );
  });

  it('moduleImports reads top-level entries only (guard self-check)', () => {
    const imports = moduleImports(LAUNDRY_MODULE);
    expect(imports).toContain('TypeOrmModule');
    expect(imports).not.toContain('LaundryOrderEntity');
  });
});
