import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderSummariesService } from './orderSummaries.service.js';
import { ServiceOrder } from './serviceOrder.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ServiceOrder])],
  providers: [OrderSummariesService],
  exports: [OrderSummariesService],
})
export class OrderSummariesModule {}
