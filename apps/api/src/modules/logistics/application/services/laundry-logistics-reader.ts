import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';
import { LaundryLogisticsEventEntity } from '../../infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../../infrastructure/persistence/laundry-logistics.entity';

export interface LegFeeForInvoicing {
  legId: string;
  direction: LaundryLogisticsDirection;
  feeMinorUnits: number;
}

export interface LegWithEvents {
  leg: LaundryLogisticsEntity;
  events: LaundryLogisticsEventEntity[];
}

// Direction order for every list: the collection leg first (spec §4.8).
const DIRECTION_ORDER: Readonly<Record<LaundryLogisticsDirection, number>> = {
  [LaundryLogisticsDirection.COLLECTION]: 0,
  [LaundryLogisticsDirection.RETURN_DELIVERY]: 1,
};

const byDirection = (
  a: { direction: LaundryLogisticsDirection },
  b: { direction: LaundryLogisticsDirection },
) => DIRECTION_ORDER[a.direction] - DIRECTION_ORDER[b.direction];

// The statuses in which a `RETURN_DELIVERY` leg is still open (spec §4.7).
const OPEN_STATUSES: readonly LaundryLogisticsStatus[] = [
  LaundryLogisticsStatus.UNSCHEDULED,
  LaundryLogisticsStatus.SCHEDULED,
  LaundryLogisticsStatus.EN_ROUTE,
  LaundryLogisticsStatus.FAILED,
];

// The logistics core's read contract (Laundry Logistics spec §4.1, §4.7,
// §4.8; plan decision a). Every read is scoped by `tenantId` in the same
// `where`, so another tenant's order reads as having no legs. Methods that
// take a `manager` run inside the caller's transaction, under its order
// lock; the legs are read without a lock of their own.
@Injectable()
export class LaundryLogisticsReader {
  constructor(
    @InjectRepository(LaundryLogisticsEntity)
    private readonly legs: Repository<LaundryLogisticsEntity>,
    @InjectRepository(LaundryLogisticsEventEntity)
    private readonly events: Repository<LaundryLogisticsEventEntity>,
  ) {}

  findLeg(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
    direction: LaundryLogisticsDirection,
  ): Promise<LaundryLogisticsEntity | null> {
    return manager.findOneBy(LaundryLogisticsEntity, {
      direction,
      laundryOrderId: orderId,
      tenantId,
    });
  }

  // The `completeLaundryOrder` guard (spec §4.7): a `RETURN_DELIVERY` leg in
  // any status but `COMPLETED` and `CANCELLED`.
  hasOpenReturnLeg(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ): Promise<boolean> {
    return manager.exists(LaundryLogisticsEntity, {
      where: {
        laundryOrderId: orderId,
        tenantId,
        direction: LaundryLogisticsDirection.RETURN_DELIVERY,
        status: In([...OPEN_STATUSES]),
      },
    });
  }

  // Billing's fee read (spec §4.8): every leg of the order, zero fees
  // included, collection first. Billing uses only these fields.
  async listFeesForInvoicing(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ): Promise<LegFeeForInvoicing[]> {
    const legs = await manager.find(LaundryLogisticsEntity, {
      select: { direction: true, feeMinorUnits: true, id: true },
      where: { laundryOrderId: orderId, tenantId },
    });
    return legs.sort(byDirection).map(({ direction, feeMinorUnits, id }) => ({
      direction,
      feeMinorUnits,
      legId: id,
    }));
  }

  // The order page's read (spec §4.9): legs by direction (collection
  // first), each with its events by `sequence ASC`.
  async listLegsWithEvents(
    orderId: string,
    tenantId: string,
  ): Promise<LegWithEvents[]> {
    const legs = await this.legs.findBy({ laundryOrderId: orderId, tenantId });
    if (legs.length === 0) {
      return [];
    }
    const events = await this.events.find({
      order: { sequence: 'ASC' },
      where: { legId: In(legs.map((leg) => leg.id)), tenantId },
    });
    return legs.sort(byDirection).map((leg) => ({
      events: events.filter((event) => event.legId === leg.id),
      leg,
    }));
  }
}
