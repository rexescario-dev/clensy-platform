import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { Role } from '../../src/platform/auth/domain/role';
import type { GateClient } from './client';
import { describeOutcome, normalizeOutcome, Outcome } from './outcome';
import { LIST_PAGE_LIMIT } from './probe';
import type {
  CrossTenantVariant,
  MissingForm,
  Prepared,
  Probe,
  ProbeArgs,
} from './probe';
import { ALL_ROLES, ROLE_MATRIX } from './role-matrix';
import type { GateWorld, TenantWorld } from './two-tenant-world';

// #92 runtime phases 3–6 (plan decisions 10–12). Each function returns the
// list of failures (prefixed per decision 4) rather than stopping at the
// first, so one run reports every defect.
export interface GateContext {
  client: GateClient;
  dataSource: DataSource;
  probes: readonly Probe[];
  world: GateWorld;
}

export interface CrossTenantTask {
  preparedOwn: Prepared;
  preparedVictim: Prepared;
  probe: Probe;
  role: Role;
  variant: CrossTenantVariant;
}

let sequence = 0;
function unique(world: GateWorld): string {
  sequence += 1;
  return `${world.run}-call-${sequence}`;
}

function cookieFor(world: GateWorld, tenant: TenantWorld, role: Role): string {
  return role === Role.SUPER_ADMIN
    ? world.superAdminCookie
    : tenant.cookies[role];
}

async function prepare(
  ctx: GateContext,
  probe: Probe,
  tenant: TenantWorld,
): Promise<Prepared> {
  return probe.prepare ? probe.prepare(ctx.world.fixtures, tenant) : {};
}

async function rowTenant(
  ctx: GateContext,
  table: string,
  id: string,
): Promise<string | null> {
  const rows = await ctx.dataSource.query(
    `SELECT "tenantId"::text AS "tenantId" FROM "${table}" WHERE id = $1`,
    [id],
  );
  return rows[0]?.tenantId ?? null;
}

async function ownCount(
  dataSource: DataSource,
  table: string,
  tenantId: string,
): Promise<number> {
  const rows = await dataSource.query(
    `SELECT count(*)::int AS count FROM "${table}" WHERE "tenantId"::text = $1`,
    [tenantId],
  );
  return rows[0].count;
}

async function checkAllowed(
  ctx: GateContext,
  probe: Probe,
  args: ProbeArgs,
  outcome: Outcome,
): Promise<string | null> {
  const declared = probe.domainRejected;
  if (
    declared &&
    outcome.kind === 'ERROR' &&
    outcome.status === declared.status &&
    declared.message.test(outcome.message)
  ) {
    return null;
  }
  if (outcome.kind !== 'OK')
    return `expected OK, got ${describeOutcome(outcome)}`;
  const { ok } = probe;
  if (ok.kind === 'figures') {
    const { figures } = outcome;
    const expected =
      typeof ok.figures === 'function' ? ok.figures(args) : ok.figures;
    const keys = Object.keys(expected);
    return figures !== undefined &&
      Object.keys(figures).length === keys.length &&
      keys.every((key) => figures[key] === expected[key])
      ? null
      : `expected figures ${JSON.stringify(expected)}, got ${describeOutcome(outcome)}`;
  }
  if (ok.kind === 'returnsId') {
    return outcome.ids.length === 1 && outcome.ids[0] === ok.id(args)
      ? null
      : `expected id ${ok.id(args)}, got ${describeOutcome(outcome)}`;
  }
  if (ok.kind === 'listIncludes') {
    return outcome.ids.includes(ok.id(args))
      ? null
      : `expected the list to include ${ok.id(args)}, got ${describeOutcome(outcome)}`;
  }
  if (outcome.ids.length !== 1)
    return `expected one created id, got ${describeOutcome(outcome)}`;
  const tenant = await rowTenant(ctx, ok.table, outcome.ids[0]);
  return tenant === args.own.tenantId
    ? null
    : `created ${ok.table} ${outcome.ids[0]} has tenantId ${tenant}, expected ${args.own.tenantId}`;
}

async function matchesMissing(
  ctx: GateContext,
  missing: MissingForm,
  outcome: Outcome,
  foreign: readonly string[],
  attacker: TenantWorld,
): Promise<string | null> {
  switch (missing.kind) {
    case 'null':
      return outcome.kind === 'NULL'
        ? null
        : `expected null, got ${describeOutcome(outcome)}`;
    case 'error':
      return outcome.kind === 'ERROR' && outcome.status === missing.status
        ? null
        : `expected ERROR ${missing.status}, got ${describeOutcome(outcome)}`;
    case 'emptyConnection':
      return outcome.kind === 'OK' &&
        outcome.ids.length === 0 &&
        outcome.totalCount === 0
        ? null
        : `expected an empty connection, got ${describeOutcome(outcome)}`;
    case 'emptyList':
      return outcome.kind === 'OK' &&
        outcome.ids.length === 0 &&
        outcome.totalCount === null
        ? null
        : `expected an empty list, got ${describeOutcome(outcome)}`;
    case 'excludes':
      return checkUnfilteredList(ctx.dataSource, {
        tenantId: attacker.tenantId,
        foreign,
        outcome,
        table: missing.table,
      });
  }
}

// Unfiltered list (`excludes`, plan decision 10, hardened after #92 M7):
// none of the declared victim ids; every returned id is a row of the
// caller's own tenant in the database; a connection page is as full as its
// totalCount allows (the gate requests 100); and the count equals the
// caller's own row count.
export async function checkUnfilteredList(
  dataSource: DataSource,
  check: {
    foreign: readonly string[];
    outcome: Outcome;
    table: string;
    tenantId: string;
  },
): Promise<string | null> {
  const { foreign, outcome, table, tenantId } = check;
  if (outcome.kind !== 'OK')
    return `expected OK, got ${describeOutcome(outcome)}`;
  const leaked = outcome.ids.filter((id) => foreign.includes(id));
  if (leaked.length > 0) return `foreign id(s) returned: ${leaked.join(', ')}`;
  const ownedRows = await dataSource.query<{ id: string }[]>(
    `SELECT id::text AS id FROM "${table}" WHERE id::text = ANY($1) AND "tenantId"::text = $2`,
    [outcome.ids, tenantId],
  );
  const owned = new Set(ownedRows.map((row) => row.id));
  const notOwn = outcome.ids.filter((id) => !owned.has(id));
  if (notOwn.length > 0) {
    return `returned id(s) not in the caller's own ${table} rows: ${notOwn.join(', ')}`;
  }
  if (
    outcome.totalCount !== null &&
    outcome.ids.length !== Math.min(outcome.totalCount, LIST_PAGE_LIMIT)
  ) {
    return `page has ${outcome.ids.length} row(s), expected min(totalCount ${outcome.totalCount}, ${LIST_PAGE_LIMIT})`;
  }
  const expected = await ownCount(dataSource, table, tenantId);
  const count = outcome.totalCount ?? outcome.ids.length;
  return count === expected
    ? null
    : `count ${count} != caller's own ${table} rows ${expected}`;
}

export async function runAuthenticationPhase(
  ctx: GateContext,
): Promise<string[]> {
  const failures: string[] = [];
  for (const probe of ctx.probes) {
    const prepared = await prepare(ctx, probe, ctx.world.a);
    const outcome = await ctx.client.execute(
      null,
      probe.sameTenant({
        own: ctx.world.a,
        prepared,
        unique: unique(ctx.world),
      }),
    );
    if (outcome.kind !== 'UNAUTHENTICATED') {
      failures.push(
        `[authentication] ${probe.key}: expected UNAUTHENTICATED, got ${describeOutcome(outcome)}`,
      );
    }
  }
  return failures;
}

export async function runRolePhase(
  ctx: GateContext,
  actor: TenantWorld,
): Promise<string[]> {
  const failures: string[] = [];
  for (const probe of ctx.probes) {
    const allowed = ROLE_MATRIX[probe.key]?.allowed ?? [];
    for (const role of ALL_ROLES) {
      const args: ProbeArgs = {
        own: actor,
        prepared: await prepare(ctx, probe, actor),
        unique: unique(ctx.world),
      };
      const outcome = await ctx.client.execute(
        cookieFor(ctx.world, actor, role),
        probe.sameTenant(args),
      );
      const problem = allowed.includes(role)
        ? await checkAllowed(ctx, probe, args, outcome)
        : outcome.kind === 'FORBIDDEN'
          ? null
          : `expected FORBIDDEN, got ${describeOutcome(outcome)}`;
      if (problem)
        failures.push(
          `[enforcement] ${probe.key} as ${role} of tenant ${actor.name}: ${problem}`,
        );
    }
  }
  return failures;
}

// Prepares every target first (both tenants), so the caller can snapshot
// after all fixture writes and before any cross-tenant call.
export async function prepareCrossTenant(
  ctx: GateContext,
  attacker: TenantWorld,
  victim: TenantWorld,
): Promise<CrossTenantTask[]> {
  const tasks: CrossTenantTask[] = [];
  for (const probe of ctx.probes) {
    const allowed = (ROLE_MATRIX[probe.key]?.allowed ?? []).filter(
      (role) => role !== Role.SUPER_ADMIN,
    );
    for (const variant of probe.crossTenant) {
      for (const role of allowed) {
        tasks.push({
          preparedOwn: await prepare(ctx, probe, attacker),
          preparedVictim: await prepare(ctx, probe, victim),
          probe,
          role,
          variant,
        });
      }
    }
  }
  return tasks;
}

export async function runCrossTenantPhase(
  ctx: GateContext,
  attacker: TenantWorld,
  victim: TenantWorld,
  tasks: readonly CrossTenantTask[],
): Promise<string[]> {
  const failures: string[] = [];
  for (const { preparedOwn, preparedVictim, probe, role, variant } of tasks) {
    const cookie = cookieFor(ctx.world, attacker, role);
    const base: ProbeArgs = {
      own: attacker,
      prepared: preparedOwn,
      unique: unique(ctx.world),
    };
    const foreign = variant.foreignIds(victim, preparedVictim);
    const where = `[isolation] ${probe.key} "${variant.name}" as ${role} of tenant ${attacker.name}`;
    const actual = await ctx.client.execute(
      cookie,
      variant.call({ ...base, foreign }),
    );
    const problem = await matchesMissing(
      ctx,
      variant.missing,
      actual,
      foreign,
      attacker,
    );
    if (problem) failures.push(`${where}: ${problem}`);
    if (variant.missing.kind !== 'excludes') {
      const control = await ctx.client.execute(
        cookie,
        variant.call({ ...base, foreign: foreign.map(() => randomUUID()) }),
      );
      if (normalizeOutcome(actual) !== normalizeOutcome(control)) {
        failures.push(
          `${where}: distinguishable from a never-existed id — actual ${describeOutcome(actual)}, control ${describeOutcome(control)}`,
        );
      }
    }
  }
  return failures;
}

export async function attackerAuditCount(
  ctx: GateContext,
  attacker: TenantWorld,
): Promise<number> {
  const rows = await ctx.dataSource.query(
    `SELECT count(*)::int AS count FROM "audit_event_entity" WHERE "actorId" = ANY($1)`,
    [attacker.adminIds],
  );
  return rows[0].count;
}
