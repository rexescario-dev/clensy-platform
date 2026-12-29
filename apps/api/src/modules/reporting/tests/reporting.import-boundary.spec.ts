import { readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative, resolve, sep } from 'path';

// B1 (#43 plan; Laundry reporting spec §4.10, Phase 1 §2.6), a source scan in
// the `loyalty.import-boundary.spec.ts` style:
//
// - nothing outside `modules/reporting` imports it, except `AppModule`;
// - reporting reaches other modules only through their application contracts:
//   no import from another module's `infrastructure/` or from an `*.entity`
//   file, no repository, and no table name;
// - reporting imports nothing from `modules/catalog` (spec §4.2 rule 6).
//
// The self-checks at the end plant one offence of each kind in the source the
// same two functions read.
const SRC_ROOT = join(__dirname, '../../..');
const APP_MODULE = join(SRC_ROOT, 'app/app.module.ts');
const MODULES_ROOT = join(SRC_ROOT, 'modules');
const REPORTING_ROOT = join(MODULES_ROOT, 'reporting');
const REPORTING_TESTS = join(REPORTING_ROOT, 'tests');

const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*|jest\.(?:mock|requireActual)\s*\(\s*)['"]([^'"]+)['"]/g;

// What an import points at, as a path from `src/`, whether it is written
// relative to the file or from the source root.
function importTargets(file: string, source: string): string[] {
  return [...source.matchAll(SPECIFIER)].map(([, specifier]) =>
    specifier.startsWith('.')
      ? relative(SRC_ROOT, resolve(dirname(file), specifier))
      : specifier.replace(/^(?:src|@)\//, ''),
  );
}

function isUnder(file: string, root: string): boolean {
  return file.startsWith(root + sep);
}

function reportingImports(file: string, source: string): string[] {
  return importTargets(file, source).filter((target) =>
    /^modules\/reporting(\/|$)/.test(target),
  );
}

function reportingOffences(file: string, source: string): string[] {
  const imports = importTargets(file, source).filter(
    (target) =>
      /^modules\/(?!reporting\/)[^/]+\/infrastructure(\/|$)/.test(target) ||
      /\.entity(\.[jt]s)?$/.test(target) ||
      /^modules\/catalog(\/|$)/.test(target),
  );
  const names = [
    ...source.matchAll(/\b(?:InjectRepository|Repository|getRepository)\b/g),
    ...source.matchAll(/\w*_entity\b/g),
  ].map(([name]) => name);
  return [...imports, ...names];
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

describe('reporting import boundary (B1; spec §4.10)', () => {
  it('nothing imports modules/reporting except AppModule', () => {
    const importers = sourceFiles(SRC_ROOT)
      .filter((file) => !isUnder(file, REPORTING_ROOT))
      .filter(
        (file) => reportingImports(file, readFileSync(file, 'utf8')).length > 0,
      );
    expect(importers).toEqual([APP_MODULE]);
  });

  it('reporting reads no table, entity or repository, and nothing of catalog', () => {
    const files = sourceFiles(REPORTING_ROOT).filter(
      (file) => !isUnder(file, REPORTING_TESTS),
    );
    expect(files).toContain(join(REPORTING_ROOT, 'reporting.module.ts'));
    const offences = files.flatMap((file) =>
      reportingOffences(file, readFileSync(file, 'utf8')).map(
        (offence) => `${relative(SRC_ROOT, file)}: ${offence}`,
      ),
    );
    expect(offences).toEqual([]);
  });

  describe('guard self-check', () => {
    const reportingFile = join(
      REPORTING_ROOT,
      'application/services/planted.ts',
    );

    it.each([
      `import { ReportingModule } from '../../../reporting/reporting.module';`,
      `import { ReportingModule } from 'src/modules/reporting/reporting.module';`,
      `const planted = await import('../../../reporting/domain/report-range');`,
    ])('catches another module importing reporting: %s', (planted) => {
      const file = join(
        MODULES_ROOT,
        'billing/application/services/planted.ts',
      );
      expect(reportingImports(file, planted)).toHaveLength(1);
    });

    it.each([
      [
        'an infrastructure path',
        `import { allocate } from '../../../billing/infrastructure/persistence/invoice-number-counter';`,
      ],
      [
        'an infrastructure path from the source root',
        `import { allocate } from 'src/modules/billing/infrastructure/persistence/invoice-number-counter';`,
      ],
      [
        'an entity file',
        `import type { PaymentEntity } from '../../../payments/payment.entity';`,
      ],
      ['Repository', `import { Repository } from 'typeorm';`],
      [
        'InjectRepository',
        `import { InjectRepository } from '@nestjs/typeorm';`,
      ],
      ['getRepository', `const rows = manager.getRepository(target);`],
      ['a table name', 'manager.query(`SELECT 1 FROM "invoice_entity"`);'],
      [
        'catalog',
        `import { PricingUnit } from '../../../catalog/domain/pricing-unit';`,
      ],
    ])('catches %s in reporting', (_kind, planted) => {
      expect(reportingOffences(reportingFile, planted)).toHaveLength(1);
    });

    it('allows an owning module’s application contract', () => {
      expect(
        reportingOffences(
          reportingFile,
          `import { PaymentSumsReader } from '../../../payments/application/services/payment-sums-reader';`,
        ),
      ).toEqual([]);
    });
  });
});
