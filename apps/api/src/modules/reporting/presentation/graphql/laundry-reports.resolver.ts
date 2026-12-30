import {
  BadRequestException,
  HttpException,
  InternalServerErrorException,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { Args, Context, Query, Resolver } from '@nestjs/graphql';
import type { OffsetConnectionType } from '@ptc-org/nestjs-query-graphql';
import type { EntityManager } from 'typeorm';
import { requireTenantId } from '../../../../platform/auth/authorization/require-tenant-id';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { PLATFORM_PAGE_DEFAULT } from '../../../../platform/graphql/paging';
import { LaundryListReportsService } from '../../application/services/laundry-list-reports.service';
import { LaundrySummaryReportsService } from '../../application/services/laundry-summary-reports.service';
import { ReportRequestBatch } from '../../application/services/report-request-batch';
import type { PeriodFigures } from '../../domain/period-summary';
import type { ReportList, ReportPage } from '../../domain/report-page';
import { parseReportRange, type ReportRange } from '../../domain/report-range';
import { REPORT_ROLES } from '../../domain/report-roles';
import {
  LaundryCustomerRankingArgs,
  LaundryPeriodSummaryArgs,
  LaundryPromotionUsageArgs,
  LaundryReportRangeArgs,
  LaundryServiceUsageArgs,
} from './laundry-reports.args';
import {
  LaundryCustomerActivityType,
  LaundryCustomerRankingQueryArgs,
  LaundryCustomerRankingRowType,
  LaundryDeliveryReportType,
  LaundryPaymentReportType,
  LaundryPeriodFiguresType,
  LaundryPeriodSummaryType,
  LaundryPromotionUsageQueryArgs,
  LaundryPromotionUsageRowType,
  LaundryReceivablesReportType,
  LaundryServiceUsageQueryArgs,
  LaundryServiceUsageRowType,
  type ReportConnectionClass,
} from './laundry-reports.types';

interface ReportListArgs extends LaundryReportRangeArgs {
  paging: { limit?: number; offset?: number };
}

// The eight laundry reports (spec §4.9). They are separate, nullable root
// fields, so one that fails does not blank the others in its document.
//
// The range, and a list's page, are checked before `ReportRequestBatch.run`,
// so a refused report reads nothing and a request whose reports are all
// refused opens no transaction. The tenant comes only from the principal.
@Resolver()
export class LaundryReportsResolver {
  // The errors already logged for each request.
  private readonly logged = new WeakMap<object, Set<unknown>>();
  private readonly logger = new Logger(LaundryReportsResolver.name);

  constructor(
    private readonly batch: ReportRequestBatch,
    private readonly lists: LaundryListReportsService,
    private readonly summaries: LaundrySummaryReportsService,
  ) {}

  @Query(() => LaundryCustomerActivityType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryCustomerActivity(
    @Args() args: LaundryReportRangeArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<LaundryCustomerActivityType> {
    const range = parseReportRange(args.startDate, args.endDate);
    const tenantId = requireTenantId(currentUser);
    return this.run(request, (manager) =>
      this.summaries.customerActivity(manager, range, tenantId),
    );
  }

  @Query(() => LaundryCustomerRankingQueryArgs.ConnectionType, {
    nullable: true,
  })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryCustomerRanking(
    @Args() args: LaundryCustomerRankingArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<OffsetConnectionType<LaundryCustomerRankingRowType>> {
    const tenantId = requireTenantId(currentUser);
    return this.runList(
      LaundryCustomerRankingQueryArgs.ConnectionType,
      args,
      request,
      (manager, range, page) =>
        this.lists.customerRanking(manager, range, args.order, page, tenantId),
    );
  }

  @Query(() => LaundryDeliveryReportType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryDeliveryReport(
    @Args() args: LaundryReportRangeArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<LaundryDeliveryReportType> {
    const range = parseReportRange(args.startDate, args.endDate);
    const tenantId = requireTenantId(currentUser);
    return this.run(request, (manager) =>
      this.summaries.deliveryReport(manager, range, tenantId),
    );
  }

  @Query(() => LaundryPaymentReportType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryPaymentReport(
    @Args() args: LaundryReportRangeArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<LaundryPaymentReportType> {
    const range = parseReportRange(args.startDate, args.endDate);
    const tenantId = requireTenantId(currentUser);
    const { methods, totals } = await this.run(request, (manager) =>
      this.summaries.paymentReport(manager, range, tenantId),
    );
    return { ...totals, methods };
  }

  @Query(() => LaundryPeriodSummaryType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryPeriodSummary(
    @Args() args: LaundryPeriodSummaryArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<LaundryPeriodSummaryType> {
    const range = parseReportRange(args.startDate, args.endDate);
    const tenantId = requireTenantId(currentUser);
    const { buckets, totals } = await this.run(request, (manager) =>
      this.summaries.periodSummary(manager, range, args.granularity, tenantId),
    );
    return {
      buckets: buckets.map((bucket) => ({
        ...toPeriodFigures(bucket),
        endDate: bucket.endDate,
        startDate: bucket.startDate,
      })),
      totals: toPeriodFigures(totals),
    };
  }

  @Query(() => LaundryPromotionUsageQueryArgs.ConnectionType, {
    nullable: true,
  })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryPromotionUsageReport(
    @Args() args: LaundryPromotionUsageArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<OffsetConnectionType<LaundryPromotionUsageRowType>> {
    const tenantId = requireTenantId(currentUser);
    return this.runList(
      LaundryPromotionUsageQueryArgs.ConnectionType,
      args,
      request,
      (manager, range, page) =>
        this.lists.promotionUsage(manager, range, page, tenantId),
    );
  }

  @Query(() => LaundryReceivablesReportType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryReceivablesReport(
    @Args() args: LaundryReportRangeArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<LaundryReceivablesReportType> {
    const range = parseReportRange(args.startDate, args.endDate);
    const tenantId = requireTenantId(currentUser);
    return this.run(request, (manager) =>
      this.summaries.receivablesReport(manager, range, tenantId),
    );
  }

  @Query(() => LaundryServiceUsageQueryArgs.ConnectionType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...REPORT_ROLES)
  async laundryServiceUsageReport(
    @Args() args: LaundryServiceUsageArgs,
    @Context('req') request: object,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<OffsetConnectionType<LaundryServiceUsageRowType>> {
    const tenantId = requireTenantId(currentUser);
    return this.runList(
      LaundryServiceUsageQueryArgs.ConnectionType,
      args,
      request,
      (manager, range, page) =>
        this.lists.serviceUsage(manager, range, page, tenantId),
    );
  }

  // A failure of the whole batch reaches every report of the request as the
  // same error, and one line is enough for it.
  private logOnce(request: object, error: unknown): void {
    const logged = this.logged.get(request) ?? new Set();
    if (logged.has(error)) return;
    this.logged.set(request, logged.add(error));
    this.logger.error(error);
  }

  // Runs one report in the request's shared snapshot. An unexpected error's
  // message can hold SQL, a table name or an id, and Apollo sends messages
  // to the client as they are. So it is logged here, and the client gets a
  // plain 500.
  private async run<T>(
    request: object,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.batch.run(request, work);
    } catch (error: unknown) {
      if (error instanceof HttpException) throw error;
      this.logOnce(request, error);
      throw new InternalServerErrorException(
        'The report could not be calculated',
      );
    }
  }

  // One page of a list report, through the library's connection. It asks for
  // one row more than the page to learn whether another page follows. The
  // report already counts its rows, so no count query is sent.
  private async runList<Row>(
    connection: ReportConnectionClass<Row>,
    args: ReportListArgs,
    request: object,
    read: (
      manager: EntityManager,
      range: ReportRange,
      page: ReportPage,
    ) => Promise<ReportList<Row>>,
  ): Promise<OffsetConnectionType<Row>> {
    const range = parseReportRange(args.startDate, args.endDate);
    const { limit, offset } = parsePage(args.paging);
    let totalCount = 0;
    return connection.createFromPromise(
      async ({ paging }) => {
        const list = await this.run(request, (manager) =>
          read(manager, range, { limit: paging.limit, offset }),
        );
        totalCount = list.totalCount;
        return list.rows;
      },
      { paging: { limit, offset } },
      () => Promise.resolve(totalCount),
    );
  }
}

// The platform has already clamped `limit`. It does not fill in a part the
// client left out, and it does not check `offset`.
function parsePage({ limit, offset }: ReportListArgs['paging']): ReportPage {
  if ((offset ?? 0) < 0) {
    throw new BadRequestException('paging.offset must not be negative');
  }
  return { limit: limit ?? PLATFORM_PAGE_DEFAULT, offset: offset ?? 0 };
}

function toPeriodFigures({
  payments,
  revenue,
  volume,
}: PeriodFigures): LaundryPeriodFiguresType {
  return { ...payments, ...revenue, ...volume };
}
