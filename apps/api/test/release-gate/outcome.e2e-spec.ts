import { classifyGraphql, classifyRest, normalizeOutcome } from './outcome';
import type { Probe } from './probe';
import { REPORT_PROBES } from './probes/reports';
import type { TenantWorld } from './two-tenant-world';

// Pure tests of #92's outcome contract (decision 8). No app, no database.
describe('release-gate outcome classifier (#92)', () => {
  const uuid = '3f1c2a4e-9b7d-4c1a-8e2f-0a1b2c3d4e5f';

  it('classifies GraphQL authentication and role failures by status or code', () => {
    expect(
      classifyGraphql(
        {
          data: null,
          errors: [
            {
              extensions: { code: 'UNAUTHENTICATED' },
              message: 'Unauthorized',
            },
          ],
        },
        'customers',
      ),
    ).toEqual({ kind: 'UNAUTHENTICATED' });
    expect(
      classifyGraphql(
        {
          data: null,
          errors: [
            {
              extensions: {
                code: 'FORBIDDEN',
                originalError: { statusCode: 403 },
              },
              message: 'Forbidden resource',
            },
          ],
        },
        'customers',
      ),
    ).toEqual({ kind: 'FORBIDDEN' });
  });

  it('treats a code that disagrees with the status as UNEXPECTED', () => {
    expect(
      classifyGraphql(
        {
          data: null,
          errors: [
            { extensions: { code: 'FORBIDDEN', status: 404 }, message: 'x' },
          ],
        },
        'customer',
      ).kind,
    ).toBe('UNEXPECTED');
  });

  it('classifies a 4xx GraphQL error with its status and message', () => {
    expect(
      classifyGraphql(
        {
          data: null,
          errors: [
            {
              extensions: { originalError: { statusCode: 404 } },
              message: `Customer ${uuid} not found`,
            },
          ],
        },
        'updateCustomer',
      ),
    ).toEqual({
      kind: 'ERROR',
      message: `Customer ${uuid} not found`,
      status: 404,
    });
  });

  it('treats 5xx, validation errors, several errors and partial data as UNEXPECTED', () => {
    const cases: unknown[] = [
      {
        data: null,
        errors: [
          { extensions: { code: 'INTERNAL_SERVER_ERROR' }, message: 'boom' },
        ],
      },
      {
        errors: [
          {
            extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
            message: 'Cannot query field',
          },
        ],
      },
      {
        data: null,
        errors: [
          { extensions: { status: 404 }, message: 'a' },
          { extensions: { status: 404 }, message: 'b' },
        ],
      },
      {
        data: { customer: { id: uuid } },
        errors: [{ extensions: { status: 404 }, message: 'a' }],
      },
      { data: {} },
    ];
    for (const body of cases) {
      expect(classifyGraphql(body, 'customer').kind).toBe('UNEXPECTED');
    }
  });

  it('extracts ids from an object, a connection and an array; null is NULL', () => {
    expect(
      classifyGraphql({ data: { customer: { id: uuid } } }, 'customer'),
    ).toEqual({ ids: [uuid], kind: 'OK', totalCount: null });
    expect(
      classifyGraphql(
        { data: { customers: { nodes: [{ id: uuid }], totalCount: 1 } } },
        'customers',
      ),
    ).toEqual({ ids: [uuid], kind: 'OK', totalCount: 1 });
    expect(
      classifyGraphql({ data: { admins: [{ id: uuid }] } }, 'admins'),
    ).toEqual({ ids: [uuid], kind: 'OK', totalCount: null });
    expect(classifyGraphql({ data: { customer: null } }, 'customer')).toEqual({
      kind: 'NULL',
    });
  });

  it('classifies REST responses by status', () => {
    expect(classifyRest(401, {})).toEqual({ kind: 'UNAUTHENTICATED' });
    expect(classifyRest(403, {})).toEqual({ kind: 'FORBIDDEN' });
    expect(classifyRest(404, { message: `Booking ${uuid} not found` })).toEqual(
      { kind: 'ERROR', message: `Booking ${uuid} not found`, status: 404 },
    );
    expect(classifyRest(200, [{ id: uuid }])).toEqual({
      ids: [uuid],
      kind: 'OK',
      totalCount: null,
    });
    expect(classifyRest(500, {}).kind).toBe('UNEXPECTED');
  });

  it('normalizes UUIDs so a foreign id and a never-existed id compare equal', () => {
    const foreign = classifyGraphql(
      {
        data: null,
        errors: [
          {
            extensions: { status: 404 },
            message: `Customer ${uuid} not found`,
          },
        ],
      },
      'x',
    );
    const control = classifyGraphql(
      {
        data: null,
        errors: [
          {
            extensions: { status: 404 },
            message: 'Customer 00000000-0000-4000-8000-000000000000 not found',
          },
        ],
      },
      'x',
    );
    expect(normalizeOutcome(foreign)).toBe(normalizeOutcome(control));
  });

  // #159: the price preview has no id of its own and its only number is
  // money, so the gate reads it by its lines' target ids, with no count.
  it("reads previewLaundryOrderPrice by its lines' target ids, with no count", () => {
    const uuid2 = '7a2b3c4d-5e6f-4a1b-9c2d-3e4f5a6b7c8d';
    const preview = (value: unknown) =>
      classifyGraphql(
        { data: { previewLaundryOrderPrice: value } },
        'previewLaundryOrderPrice',
      );
    const ok = (ids: string[]) => ({ ids, kind: 'OK', totalCount: null });

    expect(preview({ lines: [{ serviceId: uuid, addOnId: null }] })).toEqual(
      ok([uuid]),
    );
    expect(
      preview({
        lines: [
          { serviceId: uuid, addOnId: null },
          { serviceId: null, addOnId: uuid2 },
        ],
      }),
    ).toEqual(ok([uuid, uuid2]));
    expect(preview({ lines: [] })).toEqual(ok([]));

    const invalid: unknown[] = [
      { lines: [{ serviceId: null, addOnId: null }] },
      { lines: [{ addOnId: null }] },
      { lines: [{ serviceId: 5, addOnId: null }] },
      { lines: [{ serviceId: uuid, addOnId: uuid2 }] },
      { lines: [{ serviceId: uuid, addOnId: null }], totalCount: 1000 },
      {
        lines: [{ serviceId: uuid, addOnId: null }],
        nodes: [{ id: uuid }],
        totalCount: 1,
      },
      { lines: 'x' },
      { estimatedTotalMinorUnits: 1000 },
    ];
    for (const value of invalid) {
      expect({ value, kind: preview(value).kind }).toEqual({
        value,
        kind: 'UNEXPECTED',
      });
    }
  });

  it('keeps the preview rule scoped to previewLaundryOrderPrice', () => {
    expect(
      classifyGraphql(
        { data: { customer: { lines: [{ serviceId: uuid, addOnId: null }] } } },
        'customer',
      ).kind,
    ).toBe('UNEXPECTED');
    expect(
      classifyGraphql(
        { data: { previewLaundryOrderPrice: { id: uuid } } },
        'previewLaundryOrderPrice',
      ).kind,
    ).toBe('UNEXPECTED');
    expect(
      classifyGraphql(
        {
          data: null,
          errors: [{ extensions: { code: 'FORBIDDEN' }, message: 'Forbidden' }],
        },
        'previewLaundryOrderPrice',
      ),
    ).toEqual({ kind: 'FORBIDDEN' });
  });

  // #41: the balance and loyalty results have no id, only money and a
  // count, so the gate reads them as exact figures.
  const FIGURES = [
    ['customerBalance', { creditMinorUnits: 500, outstandingMinorUnits: 1500 }],
    [
      'customerLoyalty',
      { lifetimeSpendMinorUnits: 3000, paidTransactionCount: 2 },
    ],
  ] as const;

  it.each(FIGURES)(
    'reads %s as exactly its numeric figures',
    (field, figures) => {
      expect(classifyGraphql({ data: { [field]: figures } }, field)).toEqual({
        figures,
        ids: [],
        kind: 'OK',
        totalCount: null,
      });
    },
  );

  it.each(FIGURES)(
    'rejects %s with a missing, extra or non-numeric key',
    (field, figures) => {
      const [first] = Object.keys(figures);
      const missing: Record<string, unknown> = { ...figures };
      delete missing[first];
      const invalid: unknown[] = [
        missing,
        { ...figures, id: uuid },
        { ...figures, extra: 1 },
        { ...figures, [first]: '500' },
        { ...figures, [first]: null },
        [figures],
        {},
        5,
      ];
      for (const value of invalid) {
        expect({
          kind: classifyGraphql({ data: { [field]: value } }, field).kind,
          value,
        }).toEqual({ kind: 'UNEXPECTED', value });
      }
    },
  );

  // C3 (#41 plan): every other field still needs an id.
  it.each(FIGURES)(
    'keeps the figures rule scoped: the shape of %s is UNEXPECTED elsewhere',
    (field, figures) => {
      const other =
        field === 'customerBalance' ? 'customerLoyalty' : 'customerBalance';
      for (const name of ['customer', 'invoice', other]) {
        expect(classifyGraphql({ data: { [name]: figures } }, name).kind).toBe(
          'UNEXPECTED',
        );
      }
      expect(classifyRest(200, figures).kind).toBe('UNEXPECTED');
    },
  );

  // #43: a laundry report has no id either, only figures at any depth, so
  // the gate reads every number in it by its path.
  const REPORT = {
    nodes: [
      { discountMinorUnits: 100, invoiceCount: 2 },
      { discountMinorUnits: -50, invoiceCount: 1 },
    ],
    totalCount: 2,
  };
  const REPORT_FIELDS = [
    'laundryCustomerActivity',
    'laundryCustomerRanking',
    'laundryDeliveryReport',
    'laundryPaymentReport',
    'laundryPeriodSummary',
    'laundryPromotionUsageReport',
    'laundryReceivablesReport',
    'laundryServiceUsageReport',
  ];

  // A9 (#43 plan). Both halves are in one case, because the refusals alone
  // would pass without the rule.
  it.each(REPORT_FIELDS)(
    'reads every numeric leaf of %s, and refuses any other leaf',
    (field) => {
      const classify = (value: unknown) =>
        classifyGraphql({ data: { [field]: value } }, field);
      expect(classify(REPORT)).toEqual({
        figures: {
          'nodes.0.discountMinorUnits': 100,
          'nodes.0.invoiceCount': 2,
          'nodes.1.discountMinorUnits': -50,
          'nodes.1.invoiceCount': 1,
          totalCount: 2,
        },
        ids: [],
        kind: 'OK',
        totalCount: null,
      });
      expect(classify({ totals: { netMinorUnits: 5 } })).toMatchObject({
        figures: { 'totals.netMinorUnits': 5 },
        kind: 'OK',
      });
      const [row] = REPORT.nodes;
      const invalid: unknown[] = [
        { ...REPORT, nodes: [{ ...row, name: 'Ten off' }] },
        { ...REPORT, nodes: [{ ...row, id: uuid }] },
        { ...REPORT, nodes: [{ ...row, invoiceCount: '2' }] },
        { ...REPORT, nodes: [{ ...row, invoiceCount: null }] },
        { ...REPORT, nodes: [null] },
        { ...REPORT, pageInfo: { hasNextPage: false } },
        { ...REPORT, totalCount: null },
        'text',
        true,
        5,
      ];
      for (const value of invalid) {
        expect({ kind: classify(value).kind, value }).toEqual({
          kind: 'UNEXPECTED',
          value,
        });
      }
      // A null report is still a missing result, not figures.
      expect(classify(null)).toEqual({ kind: 'NULL' });
    },
  );

  // A report probe proves isolation only if the other tenant's figures would
  // fail it.
  it('expects different figures of tenants A and B for each of the eight reports', () => {
    const expectedOf = ({ ok }: Probe, name: TenantWorld['name']) => {
      if (ok.kind !== 'figures' || typeof ok.figures !== 'function') {
        throw new Error('A report probe needs figures for each tenant');
      }
      return ok.figures({
        own: { name } as TenantWorld,
        prepared: {},
        unique: '',
      });
    };
    expect(REPORT_PROBES.map(({ key }) => key).sort()).toEqual(
      REPORT_FIELDS.map((field) => `Query.${field}`),
    );
    for (const probe of REPORT_PROBES) {
      expect({ figures: expectedOf(probe, 'A'), key: probe.key }).not.toEqual({
        figures: expectedOf(probe, 'B'),
        key: probe.key,
      });
    }
  });

  // C2 (#43 plan): every other field still needs an id.
  it('keeps the report rule scoped: the shape of a report is UNEXPECTED elsewhere', () => {
    for (const name of [
      'customers',
      'invoice',
      'customerBalance',
      'previewLaundryOrderPrice',
      'laundryOrders',
      'laundryPeriodSummaries',
    ]) {
      expect({
        kind: classifyGraphql({ data: { [name]: REPORT } }, name).kind,
        name,
      }).toEqual({ kind: 'UNEXPECTED', name });
    }
    expect(classifyRest(200, REPORT).kind).toBe('UNEXPECTED');
  });
});
