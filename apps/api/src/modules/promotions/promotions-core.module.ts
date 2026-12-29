import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppliedDiscountReader } from './application/services/applied-discount-reader';
import { AppliedPromotionReader } from './application/services/applied-promotion-reader';
import { AppliedPromotionEntity } from './infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from './infrastructure/persistence/promotion.entity';

// The promotions core (Laundry Promotions spec §4.12; plan P1). It
// registers the two promotion entities (so `autoLoadEntities` and the test
// fixtures see them) and provides and exports `AppliedDiscountReader`, the
// applied discount read for invoice generation (§4.8; plan P4). It imports
// nothing from laundry, billing or catalog, so `BillingModule` imports it
// (the one Billing→Core edge) with no cycle and no `forwardRef`
// (`tests/promotions.module-graph.spec.ts`). `AppModule` reaches it only
// through `PromotionsModule` and `BillingModule`.
@Module({
  exports: [AppliedDiscountReader, AppliedPromotionReader],
  imports: [
    TypeOrmModule.forFeature([PromotionEntity, AppliedPromotionEntity]),
  ],
  providers: [AppliedDiscountReader, AppliedPromotionReader],
})
export class PromotionsCoreModule {}
