import type {
  ApolloServerPlugin,
  GraphQLRequestListener,
} from '@apollo/server';
import { Plugin } from '@nestjs/apollo';
import { ReportRequestBatch } from '../../application/services/report-request-batch';

// What `graphql.module.ts` puts on the context. `req` is the HTTP request
// itself, so it is the same object here and in the resolver. That needs one
// operation per HTTP request: with Apollo's `allowBatchedHttpRequests` on, the
// operations of one request would share `req`, and so one batch.
interface ReportContext {
  req: object;
}

const REPORT_FIELDS: ReadonlySet<string> = new Set([
  'laundryCustomerActivity',
  'laundryCustomerRanking',
  'laundryDeliveryReport',
  'laundryPaymentReport',
  'laundryPeriodSummary',
  'laundryPromotionUsageReport',
  'laundryReceivablesReport',
  'laundryServiceUsageReport',
]);

// Tells the batch which reports a request holds: `begin` when a report field
// starts, `end` when it settles, whether it answered or was refused.
// `graphql` starts every root field of a query in one synchronous pass, and
// a resolver's guard is always awaited, so every report has begun before the
// first one can run. Aliases, fragments and `@skip` need no handling. A
// report missing from the list above fails on every call, because it runs
// without `begin`.
@Plugin()
export class ReportBatchPlugin implements ApolloServerPlugin<ReportContext> {
  constructor(private readonly batch: ReportRequestBatch) {}

  requestDidStart(): Promise<GraphQLRequestListener<ReportContext>> {
    return Promise.resolve({
      executionDidStart: () =>
        Promise.resolve({
          willResolveField: ({ contextValue: { req }, info }) => {
            const isReport =
              info.parentType.name === 'Query' &&
              REPORT_FIELDS.has(info.fieldName);
            if (!isReport) return;
            this.batch.begin(req);
            return () => this.batch.end(req);
          },
        }),
    });
  }
}
