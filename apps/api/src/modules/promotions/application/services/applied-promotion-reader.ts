import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

export interface AppliedPromotionSnapshot {
  id: string;
  promotionId: string | null;
  appliedAt: Date;
  code: string | null;
  name: string;
}

// The promotions core's read contract for applied-promotion snapshots by id
// (#43 spec §4.10). It reads the frozen snapshot only, never the live
// promotion. A removed application is still found: an invoice generated
// before the removal keeps its pointer.
@Injectable()
export class AppliedPromotionReader {
  // One snapshot for each distinct id. An id that is not this tenant's is
  // absent.
  async findSnapshots(
    manager: EntityManager,
    ids: readonly string[],
    tenantId: string,
  ): Promise<AppliedPromotionSnapshot[]> {
    if (ids.length === 0) {
      return [];
    }
    // LIMIT 1 stops PostgreSQL from flattening the LATERAL lookup into a
    // join, which could then scan the whole table: do not remove it.
    const rows: AppliedPromotionSnapshot[] = await manager.query(
      `SELECT applied."id", applied."promotionId", applied."name",
              applied."code", applied."appliedAt"
         FROM (SELECT DISTINCT unnest($1::uuid[]) AS "id") wanted
        CROSS JOIN LATERAL (
              SELECT "id", "promotionId", "name", "code", "appliedAt"
                FROM "applied_promotion_entity"
               WHERE "id" = wanted."id"
                 AND "tenantId" = $2
               LIMIT 1
        ) applied`,
      [ids, tenantId],
    );
    return rows;
  }
}
