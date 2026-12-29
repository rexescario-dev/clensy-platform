import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

// Customers' read contract for current names by id (#43 spec §4.10). It
// supplies the full name and nothing else about the customer.
@Injectable()
export class CustomerNamesReader {
  // An id that is not a customer of this tenant is absent.
  async findNames(
    manager: EntityManager,
    ids: readonly string[],
    tenantId: string,
  ): Promise<Map<string, string>> {
    if (ids.length === 0) {
      return new Map();
    }
    // LIMIT 1 stops PostgreSQL from flattening the LATERAL lookup into a
    // join, which could then scan every customer: do not remove it.
    const rows: { id: string; fullName: string }[] = await manager.query(
      `SELECT customer."id", customer."fullName"
         FROM (SELECT DISTINCT unnest($1::uuid[]) AS "id") wanted
        CROSS JOIN LATERAL (
              SELECT "id", "fullName"
                FROM "customer_entity"
               WHERE "id" = wanted."id"
                 AND "tenantId" = $2
               LIMIT 1
        ) customer`,
      [ids, tenantId],
    );
    return new Map(rows.map((row) => [row.id, row.fullName]));
  }
}
