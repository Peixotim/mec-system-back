import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from '../customers/customers.module.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { OrderSummariesModule } from './orderSummaries.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { ServiceOrder } from './serviceOrder.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServiceOrder]),
    CustomersModule,
    VehiclesModule,
    OrderSummariesModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
