import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppliedPromotionEntity } from './infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from './infrastructure/persistence/promotion.entity';

// The promotions core (Laundry Promotions spec §4.12; plan P1). It
// registers the two promotion entities (so `autoLoadEntities` and the test
// fixtures see them) and imports nothing from laundry, billing or catalog,
// so `BillingModule` can import it for the applied discount read (Task 8,
// `AppliedDiscountReader`) with no cycle and no `forwardRef`
// (`tests/promotions.module-graph.spec.ts`). `AppModule` reaches it only
// through `PromotionsModule`.
@Module({
  imports: [
    TypeOrmModule.forFeature([PromotionEntity, AppliedPromotionEntity]),
  ],
})
export class PromotionsCoreModule {}
