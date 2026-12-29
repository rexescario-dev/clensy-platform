import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { toExactNumber } from '../../../../platform/database/exact-number';
import type { InstantRange } from '../../../../platform/time/instant-range';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../domain/laundry-logistics-event-type';

export interface LogisticsEventCount {
  count: number;
  direction: LaundryLogisticsDirection;
  type: LaundryLogisticsEventType;
}

// The logistics core's read contract for how many events of each type
// occurred over a range (#43 spec §4.10). It counts history rows, so a leg
// that fails twice counts twice.
@Injectable()
export class LogisticsEventCountsReader {
  // Every event type is counted. A pair with no event is absent.
  async countByDirection(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<LogisticsEventCount[]> {
    // An event has no direction of its own: it is the leg's. LIMIT 1 stops
    // PostgreSQL from flattening the LATERAL lookup into a join, which could
    // then scan every leg: do not remove it.
    const rows: (Omit<LogisticsEventCount, 'count'> & { count: string })[] =
      await manager.query(
        `SELECT leg."direction", event."type", COUNT(*)::text AS "count"
           FROM "laundry_logistics_event_entity" event
          CROSS JOIN LATERAL (
                SELECT "direction"
                  FROM "laundry_logistics_entity"
                 WHERE "id" = event."legId"
                   AND "tenantId" = event."tenantId"
                 LIMIT 1
          ) leg
          WHERE event."tenantId" = $1
            AND event."occurredAt" >= $2
            AND event."occurredAt" < $3
          GROUP BY leg."direction", event."type"`,
        [tenantId, range.from, range.before],
      );
    return rows.map((row) => ({
      count: toExactNumber(row.count, 'Logistics event count'),
      direction: row.direction,
      type: row.type,
    }));
  }
}
