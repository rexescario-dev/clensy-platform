import { INestApplication } from '@nestjs/common';
import { GraphQLSchemaHost } from '@nestjs/graphql';
import { Test, TestingModule } from '@nestjs/testing';
import {
  getNamedType,
  GraphQLEnumType,
  GraphQLObjectType,
  GraphQLSchema,
  isCompositeType,
  isListType,
  isNonNullType,
  isObjectType,
} from 'graphql';
import { App } from 'supertest/types';
import { AppModule } from '../src/app/app.module';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import { PLATFORM_PAGE_DEFAULT } from '../src/platform/graphql/paging';

const ROOT_CONNECTIONS: Array<{
  field: string;
  connection: string;
  sortFields: string;
  sortColumns: string[];
}> = [
  {
    connection: 'BookingConnection',
    field: 'bookings',
    sortColumns: ['scheduledAt', 'id'],
    sortFields: 'BookingSortFields',
  },
  {
    connection: 'CustomerConnection',
    field: 'customers',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'CustomerSortFields',
  },
  {
    connection: 'PropertyConnection',
    field: 'customerProperties',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'PropertySortFields',
  },
  {
    connection: 'CleanerConnection',
    field: 'cleaners',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'CleanerSortFields',
  },
  {
    connection: 'TeamConnection',
    field: 'teams',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'TeamSortFields',
  },
  {
    connection: 'ServiceConnection',
    field: 'services',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'ServiceSortFields',
  },
  {
    connection: 'AddOnConnection',
    field: 'addOns',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'AddOnSortFields',
  },
  {
    connection: 'CleaningJobConnection',
    field: 'jobs',
    sortColumns: ['scheduledAt', 'id'],
    sortFields: 'CleaningJobSortFields',
  },
  {
    connection: 'LaundryOrderConnection',
    field: 'laundryOrders',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'LaundryOrderSortFields',
  },
  {
    connection: 'InvoiceConnection',
    field: 'invoices',
    sortColumns: ['issueDate', 'createdAt', 'id'],
    sortFields: 'InvoiceSortFields',
  },
  {
    connection: 'PromotionConnection',
    field: 'promotions',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'PromotionSortFields',
  },
];

// The paged report lists (#43). RFC §12 Exception 1 lets exactly these omit
// `filter` and `sorting`, because each report's order is part of its
// definition. They are nullable so that one failed report does not blank the
// others in its document. Every other rule of a root connection holds.
const REPORT_CONNECTIONS: Array<{ field: string; connection: string }> = [
  {
    connection: 'LaundryServiceUsageConnection',
    field: 'laundryServiceUsageReport',
  },
  {
    connection: 'LaundryPromotionUsageConnection',
    field: 'laundryPromotionUsageReport',
  },
  {
    connection: 'LaundryCustomerRankingConnection',
    field: 'laundryCustomerRanking',
  },
];

// Every output field that returns a plain list of objects (RFC §12.3). A new
// one fails until it is named here, which needs an Accepted exception.
const PLAIN_OBJECT_LISTS: readonly string[] = [
  // RFC §12 Exception 2: the fixed breakdowns of the laundry reports (#43).
  'LaundryDeliveryReport.directions',
  'LaundryPaymentReport.methods',
  'LaundryPeriodSummary.buckets',
  'LaundryReceivablesReport.statuses',
  // The legacy deferred exception of RFC §4.6.
  'Query.admins',
];

// Plain lists that shipped before RFC §12. No exception covers them, and
// naming them here does not approve them (§12.3).
const UNCOVERED_PLAIN_OBJECT_LISTS: readonly string[] = [
  'LaundryLogistics.events',
  'LaundryPricePreview.lines',
  'Query.assignableLaundryLogisticsStaff',
  'Query.laundryLogistics',
  'Query.selectablePromotionsForLaundryOrder',
];

const NESTED_CONNECTIONS: Array<{
  parent: string;
  field: string;
  sortFields: string;
  sortColumns: string[];
}> = [
  {
    field: 'properties',
    parent: 'Customer',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'PropertySortFields',
  },
  {
    field: 'bookings',
    parent: 'Property',
    sortColumns: ['scheduledAt', 'id'],
    sortFields: 'BookingSortFields',
  },
  {
    field: 'cleaners',
    parent: 'Team',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'CleanerSortFields',
  },
  {
    field: 'items',
    parent: 'Checklist',
    sortColumns: ['position', 'id'],
    sortFields: 'ChecklistItemSortFields',
  },
  {
    field: 'lines',
    parent: 'LaundryOrder',
    sortColumns: ['createdAt', 'id'],
    sortFields: 'LaundryOrderLineSortFields',
  },
  {
    field: 'lines',
    parent: 'Invoice',
    sortColumns: ['createdAt', 'id', 'kind'],
    sortFields: 'InvoiceLineSortFields',
  },
  {
    field: 'payments',
    parent: 'Invoice',
    sortColumns: ['paidAt', 'createdAt', 'id'],
    sortFields: 'PaymentSortFields',
  },
];

const GENERATED_CRUD = /^(create|update|delete)(One|Many)[A-Z]/;
const GENERATED_RELATION = /^(add|set|remove)[A-Z].+(To|On|From)[A-Z]/;

// Hand-written mutations whose names happen to match GENERATED_RELATION.
// Exact names only: the pattern stays in force for every other mutation.
const GENERATED_RELATION_EXEMPT: ReadonlySet<string> = new Set([
  // Laundry Promotions spec §4.9 fixes this name. It is the custom
  // promotions resolver's mutation (#40), not a nestjs-query relation
  // mutation: no relation of LaundryOrder is exposed for writing.
  'removePromotionFromLaundryOrder',
]);

function looksGeneratedRelation(name: string): boolean {
  return GENERATED_RELATION.test(name) && !GENERATED_RELATION_EXEMPT.has(name);
}

function connectionType(
  schema: GraphQLSchema,
  typeName: string,
): GraphQLObjectType {
  const type = schema.getType(typeName);
  expect(type).toBeDefined();
  expect(isObjectType(type)).toBe(true);
  return type as GraphQLObjectType;
}

function enumValues(schema: GraphQLSchema, typeName: string): string[] {
  const type = schema.getType(typeName) as GraphQLEnumType | undefined;
  expect(type).toBeDefined();
  return type!.getValues().map((value) => value.name);
}

describe('paginated collection schema allowlist (Task 8)', () => {
  let app: INestApplication<App>;
  let schema: GraphQLSchema;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    applyPlatformPipes(app);
    await app.init();
    schema = app.get(GraphQLSchemaHost).schema;
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('exposes every §4.2 root as an offset connection with totalCount and paging', () => {
    const queryFields = schema.getQueryType()!.getFields();
    for (const row of ROOT_CONNECTIONS) {
      const field = queryFields[row.field];
      expect(field).toBeDefined();
      expect(field.type.toString()).toBe(`${row.connection}!`);
      expect(field.args.map((arg) => arg.name).sort()).toEqual(
        expect.arrayContaining(['paging']),
      );
      const paging = field.args.find((arg) => arg.name === 'paging');
      expect(paging?.type.toString()).toMatch(/OffsetPaging/);
      expect(paging?.defaultValue).toEqual({ limit: PLATFORM_PAGE_DEFAULT });

      const connection = connectionType(schema, row.connection);
      expect(Object.keys(connection.getFields()).sort()).toEqual(
        ['nodes', 'pageInfo', 'totalCount'].sort(),
      );
      expect(connection.getFields()).not.toHaveProperty('edges');
    }
  });

  it('exposes every report list as a nullable offset connection without filter or sorting (RFC §12)', () => {
    const queryFields = schema.getQueryType()!.getFields();
    for (const row of REPORT_CONNECTIONS) {
      const field = queryFields[row.field];
      expect(field).toBeDefined();
      expect(field.type.toString()).toBe(row.connection);
      const args = field.args.map((arg) => arg.name);
      expect(args).not.toContain('filter');
      expect(args).not.toContain('sorting');
      const paging = field.args.find((arg) => arg.name === 'paging');
      expect(paging?.type.toString()).toMatch(/OffsetPaging/);
      expect(paging?.defaultValue).toEqual({ limit: PLATFORM_PAGE_DEFAULT });

      const connection = connectionType(schema, row.connection);
      expect(Object.keys(connection.getFields()).sort()).toEqual(
        ['nodes', 'pageInfo', 'totalCount'].sort(),
      );
      expect(connection.getFields()).not.toHaveProperty('edges');
    }
  });

  // C1 (#43 plan; RFC §12.3).
  it('returns a plain list of objects only from the named fields', () => {
    const found: string[] = [];
    for (const type of Object.values(schema.getTypeMap())) {
      if (!isObjectType(type) || type.name.startsWith('__')) continue;
      const fields = type.getFields();
      const isConnection = 'nodes' in fields && 'pageInfo' in fields;
      for (const [name, { type: fieldType }] of Object.entries(fields)) {
        const list = isNonNullType(fieldType) ? fieldType.ofType : fieldType;
        if (!isListType(list) || !isCompositeType(getNamedType(list))) {
          continue;
        }
        if (isConnection && name === 'nodes') continue;
        found.push(`${type.name}.${name}`);
      }
    }
    expect(found.sort()).toEqual(
      [...PLAIN_OBJECT_LISTS, ...UNCOVERED_PLAIN_OBJECT_LISTS].sort(),
    );
  });

  it('exposes every §4.2 nest as an offset connection without totalCount', () => {
    for (const row of NESTED_CONNECTIONS) {
      const parent = connectionType(schema, row.parent);
      const field = parent.getFields()[row.field];
      expect(field).toBeDefined();
      expect(field.type.toString()).toMatch(/Connection!$/);
      expect(field.type.toString()).not.toMatch(/^\[/);
      expect(field.args.map((arg) => arg.name)).toContain('paging');
      const paging = field.args.find((arg) => arg.name === 'paging');
      expect(paging?.type.toString()).toMatch(/OffsetPaging/);
      expect(paging?.defaultValue).toEqual({ limit: PLATFORM_PAGE_DEFAULT });

      const nestedTypeName = field.type.toString().replace(/!$/, '');
      const nested = connectionType(schema, nestedTypeName);
      const nestedFields = Object.keys(nested.getFields()).sort();
      expect(nestedFields).toEqual(
        expect.arrayContaining(['nodes', 'pageInfo']),
      );
      expect(nestedFields).not.toContain('totalCount');
      expect(nestedFields).not.toContain('edges');
    }
  });

  it('accepts default-sort columns as generated SortFields', () => {
    for (const row of ROOT_CONNECTIONS) {
      expect(enumValues(schema, row.sortFields)).toEqual(
        expect.arrayContaining(row.sortColumns),
      );
    }
    for (const row of NESTED_CONNECTIONS) {
      expect(enumValues(schema, row.sortFields)).toEqual(
        expect.arrayContaining(row.sortColumns),
      );
    }
  });

  it('keeps leftover array collections and generated CRUD off the schema', () => {
    const queryFields = schema.getQueryType()!.getFields();
    expect(queryFields.allBookings).toBeUndefined();
    expect(queryFields.properties).toBeUndefined();
    expect(queryFields.checklists).toBeUndefined();
    expect(queryFields.pricings).toBeUndefined();

    for (const name of [
      'customers',
      'customerProperties',
      'cleaners',
      'teams',
      'services',
      'addOns',
      'jobs',
      'bookings',
    ]) {
      expect(queryFields[name].type.toString()).not.toMatch(/^\[/);
    }

    expect(queryFields.admins.type.toString()).toBe('[Admin!]!');
    expect(queryFields.customer.type.toString()).toBe('Customer');
    expect(queryFields.property.type.toString()).toBe('Property');
    expect(queryFields.cleaner.type.toString()).toBe('Cleaner');
    expect(queryFields.team.type.toString()).toBe('Team');
    expect(queryFields.service.type.toString()).toBe('Service');
    expect(queryFields.job.type.toString()).toBe('CleaningJob');
    expect(queryFields.booking.type.toString()).toBe('Booking!');
    expect(queryFields.addOn).toBeUndefined();

    expect(schema.getType('PageInfo')).toBeUndefined();
    expect(schema.getType('CursorPaging')).toBeUndefined();
    expect(schema.getType('OffsetPageInfo')).toBeDefined();

    const mutationNames = Object.keys(schema.getMutationType()!.getFields());
    for (const name of mutationNames) {
      expect(name).not.toMatch(GENERATED_CRUD);
      expect({ name, generatedRelation: looksGeneratedRelation(name) }).toEqual(
        { name, generatedRelation: false },
      );
    }
    // Every exemption names a live mutation, so a stale entry cannot stay.
    for (const name of GENERATED_RELATION_EXEMPT) {
      expect(mutationNames).toContain(name);
    }
  });

  it('exempts exactly the listed names from the generated-relation pattern', () => {
    // The exemption is by exact name: near neighbours still match.
    expect(looksGeneratedRelation('removePromotionFromLaundryOrder')).toBe(
      false,
    );
    expect(looksGeneratedRelation('removeTagFromLaundryOrder')).toBe(true);
    expect(looksGeneratedRelation('addPromotionToLaundryOrder')).toBe(true);
    expect(looksGeneratedRelation('removePromotionsFromLaundryOrder')).toBe(
      true,
    );
  });
});
