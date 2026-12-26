import { Injectable } from '@nestjs/common';
import { EntityManager, IsNull } from 'typeorm';
import { AppliedPromotionEntity } from '../../infrastructure/persistence/applied-promotion.entity';

// What invoice generation copies from the order's applied promotion
// (Laundry Promotions spec §4.8; plan P4).
export interface AppliedDiscountForInvoicing {
  appliedPromotionId: string;
  discountMinorUnits: number;
  // The snapshot's name, and its code when it has one: "Welcome 10%
  // (WELCOME10)". At most 100 + 32 + 3 characters, within the invoice's
  // `discountDescription varchar(140)`.
  description: string;
}

// The promotions core's read contract for billing (plan P1, P4). Billing
// imports `PromotionsCoreModule` for this reader and nothing else from
// promotions (`tests/promotions.module-graph.spec.ts`).
//
// `findForInvoicing` runs on the generation transaction's manager, under
// the order row lock that apply and remove also take (§4.5, §4.7), so the
// in-effect row it reads cannot change before the invoice commits. It reads
// the applied row's snapshot only, never the live promotion (A1): editing,
// deactivating or ending the promotion changes nothing here, and
// eligibility is not re-checked (§4.8). Scoped by `{ laundryOrderId,
// tenantId }`, so another tenant's order reads as having none.
@Injectable()
export class AppliedDiscountReader {
  async findForInvoicing(
    manager: EntityManager,
    laundryOrderId: string,
    tenantId: string,
  ): Promise<AppliedDiscountForInvoicing | null> {
    const applied = await manager.findOne(AppliedPromotionEntity, {
      where: { laundryOrderId, tenantId, removedAt: IsNull() },
    });
    if (!applied) {
      return null;
    }
    return {
      appliedPromotionId: applied.id,
      description:
        applied.code === null
          ? applied.name
          : `${applied.name} (${applied.code})`,
      discountMinorUnits: applied.discountMinorUnits,
    };
  }
}
