import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { Role } from '../src/platform/auth/domain/role';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import { withCapturedSql } from './helpers/capture-sql';
import {
  createTestTenant,
  removeTestTenants,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';

// Opt-in performance evidence (#182, spec §9.5.7). Owner bar: each SQL
// statement a search sends runs under 100 ms database execution time at p95
// over at least 20 runs, against one tenant with at least 10,000 customers.
// Each statement is measured on its own; the per-search sum is diagnostic.
// Run: CUSTOMER_SEARCH_PERF=1 [CUSTOMER_SEARCH_PERF_OUT=<file>] pnpm test:e2e
// customer-search.performance
const CUSTOMER_COUNT = 10_000;
const RUNS = 20;
const BAR_MS = 100;
const PARAMETERS_MARKER = ' -- PARAMETERS: ';
const TEXTS = [
  'ana',
  'ana reyes',
  'perf customer 4',
  '555-1',
  '@example.com',
  'perf-4321@example.com',
  'zz-no-match',
];

// The shipped `Customers` operation's selection (contains read).
const CONTAINS = `query($f: CustomerFilter, $p: OffsetPaging, $s: [CustomerSort!]) {
  customers(filter: $f, paging: $p, sorting: $s) {
    totalCount
    pageInfo { hasNextPage hasPreviousPage }
    nodes { id fullName email phone }
  }
}`;

// `CustomersByExactEmail`'s selection (exact read).
const EXACT = `query($f: CustomerFilter, $p: OffsetPaging) {
  customers(filter: $f, paging: $p) {
    nodes { id fullName email phone }
  }
}`;

type Kind = 'contains-count' | 'contains-nodes' | 'exact-nodes';

interface StatementReport {
  text: string;
  kind: Kind;
  sql: string;
  parameters: unknown[];
  executionTimesMs: number[];
  p50Ms: number;
  p95Ms: number;
  indexes: string[];
  nodeTypes: string[];
  firstRunPlan: unknown;
}

interface ReadReport {
  text: string;
  read: 'contains' | 'exact';
  roundTripMs: number;
  statementCount: number;
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

function nearestRank(samples: number[], percentile: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.ceil((percentile / 100) * sorted.length);
  return sorted[Math.max(0, rank - 1)];
}

interface ExplainRow {
  'QUERY PLAN': { 'Execution Time': number; Plan: PlanNode }[];
}

interface PlanNode {
  'Node Type'?: string;
  'Index Name'?: string;
  Plans?: PlanNode[];
}

function walkPlan(node: PlanNode, indexes: Set<string>, types: Set<string>) {
  if (node['Node Type']) types.add(node['Node Type']);
  if (node['Index Name']) indexes.add(node['Index Name']);
  for (const child of node.Plans ?? []) walkPlan(child, indexes, types);
}

(process.env.CUSTOMER_SEARCH_PERF === '1' ? describe : describe.skip)(
  'customer search performance (opt-in)',
  () => {
    jest.setTimeout(600_000);

    let app: INestApplication<App>;
    let dataSource: DataSource;
    let cookie: string;
    // Assigned before seeding so afterAll removes it even after a partial seed.
    let tenantId = '';
    const statements: StatementReport[] = [];
    const reads: ReadReport[] = [];
    let tenantRows = 0;
    let totalRows = 0;

    function gql(query: string, variables: object) {
      return request(app.getHttpServer())
        .post('/graphql')
        .set('Cookie', cookie)
        .send({ query, variables });
    }

    async function capture(
      query: string,
      variables: object,
    ): Promise<{ sqls: { sql: string; parameters: unknown[] }[]; ms: number }> {
      const started = process.hrtime.bigint();
      const { result, queries } = await withCapturedSql(dataSource, () =>
        gql(query, variables),
      );
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      expect(result.body.errors).toBeUndefined();
      const sqls = queries
        .filter((q) => q.includes('customer_entity'))
        .map((q) => {
          const at = q.indexOf(PARAMETERS_MARKER);
          return at === -1
            ? { sql: q, parameters: [] as unknown[] }
            : {
                sql: q.slice(0, at),
                parameters: JSON.parse(
                  q.slice(at + PARAMETERS_MARKER.length),
                ) as unknown[],
              };
        });
      return { sqls, ms };
    }

    async function measure(
      text: string,
      kind: Kind,
      sql: string,
      parameters: unknown[],
    ) {
      const times: number[] = [];
      let firstRunPlan: unknown;
      const indexes = new Set<string>();
      const types = new Set<string>();
      for (let run = 0; run < RUNS; run++) {
        const raw: unknown = await dataSource.query(
          `EXPLAIN (ANALYZE, FORMAT JSON) ${sql}`,
          parameters,
        );
        const rows = raw as ExplainRow[];
        const entry = rows[0]['QUERY PLAN'][0];
        times.push(entry['Execution Time']);
        walkPlan(entry.Plan, indexes, types);
        if (run === 0) firstRunPlan = rows[0]['QUERY PLAN'];
      }
      statements.push({
        executionTimesMs: times,
        firstRunPlan,
        indexes: [...indexes],
        kind,
        nodeTypes: [...types],
        p50Ms: nearestRank(times, 50),
        p95Ms: nearestRank(times, 95),
        parameters,
        sql,
        text,
      });
    }

    beforeAll(async () => {
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = moduleFixture.createNestApplication();
      app.use(cookieParser());
      applyPlatformPipes(app);
      await app.init();
      dataSource = moduleFixture.get(DataSource);

      tenantId = await createTestTenant(dataSource);
      await dataSource.query(
        `INSERT INTO "customer_entity" ("tenantId", "fullName", "email", "phone")
         SELECT $1,
                CASE WHEN n <= 30 THEN 'Ana Reyes' ELSE 'Perf Customer ' || n END,
                'perf-' || n || '@example.com',
                CASE WHEN n <= 30 THEN '555-1' ELSE '555-' || n END
         FROM generate_series(1, $2::int) AS n`,
        [tenantId, CUSTOMER_COUNT],
      );
      const scheduler = await seedTenantAdmin(
        dataSource,
        Role.SCHEDULER,
        tenantId,
      );
      await dataSource.query(`ANALYZE "customer_entity"`);
      const login = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: `mutation L($i: LoginInput!) { login(loginInput: $i) { success } }`,
          variables: {
            i: { email: scheduler.email, password: scheduler.password },
          },
        });
      cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(
        ';',
      )[0];
    });

    afterAll(async () => {
      try {
        if (tenantId) await removeTestTenants(dataSource, [tenantId]);
      } finally {
        await app?.close();
      }
    });

    it('keeps every customer-search statement under 100 ms at p95', async () => {
      // Whatever was measured is written even when a statement fails
      // mid-loop; an incomplete run is marked and its bar is not asserted.
      let complete = false;
      try {
        for (const text of TEXTS) {
          const pattern = { iLike: `%${escapeLike(text)}%` };
          const contains = await capture(CONTAINS, {
            f: {
              or: [
                { fullName: pattern },
                { phone: pattern },
                { email: pattern },
              ],
            },
            p: { limit: 20 },
            s: [
              { direction: 'ASC', field: 'fullName' },
              { direction: 'ASC', field: 'id' },
            ],
          });
          const exact = await capture(EXACT, {
            f: { email: { iLike: escapeLike(text) } },
            p: { limit: 1 },
          });
          reads.push(
            {
              read: 'contains',
              roundTripMs: contains.ms,
              statementCount: contains.sqls.length,
              text,
            },
            {
              read: 'exact',
              roundTripMs: exact.ms,
              statementCount: exact.sqls.length,
              text,
            },
          );
          // 3 statements per text: contains nodes, contains count, exact nodes.
          expect(contains.sqls).toHaveLength(2);
          expect(exact.sqls).toHaveLength(1);
          const count = contains.sqls.filter((s) => /count\(/i.test(s.sql));
          const nodes = contains.sqls.filter((s) => !/count\(/i.test(s.sql));
          expect(count).toHaveLength(1);
          expect(nodes).toHaveLength(1);
          await measure(
            text,
            'contains-nodes',
            nodes[0].sql,
            nodes[0].parameters,
          );
          await measure(
            text,
            'contains-count',
            count[0].sql,
            count[0].parameters,
          );
          await measure(
            text,
            'exact-nodes',
            exact.sqls[0].sql,
            exact.sqls[0].parameters,
          );
        }
        complete = true;
      } finally {
        const counts = await dataSource.query(
          `SELECT (SELECT count(*)::int FROM "customer_entity" WHERE "tenantId" = $1) AS tenant,
                  (SELECT count(*)::int FROM "customer_entity") AS total`,
          [tenantId],
        );
        tenantRows = counts[0].tenant;
        totalRows = counts[0].total;

        const perSearch = TEXTS.map((text) => ({
          text,
          p95SumMs: statements
            .filter((s) => s.text === text)
            .reduce((sum, s) => sum + s.p95Ms, 0),
        }));
        const report = {
          tenantId,
          barMs: BAR_MS,
          ...(complete ? {} : { incomplete: true }),
          graphqlRoundTripDiagnostic: reads,
          percentileMethod: 'nearest-rank over the runs',
          perSearchP95SumDiagnostic: perSearch,
          runsPerStatement: RUNS,
          statements,
          tenantCustomerRows: tenantRows,
          totalCustomerRows: totalRows,
        };
        const out = process.env.CUSTOMER_SEARCH_PERF_OUT;
        if (out) {
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, JSON.stringify(report, null, 2));
        }
      }

      expect(tenantRows).toBeGreaterThanOrEqual(10_000);
      expect(statements).toHaveLength(TEXTS.length * 3);
      for (const s of statements) {
        expect({ text: s.text, kind: s.kind, p95: s.p95Ms < BAR_MS }).toEqual({
          text: s.text,
          kind: s.kind,
          p95: true,
        });
      }
    });
  },
);
