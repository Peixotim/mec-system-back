import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from '../customers/customers.module.js';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { EntriesController } from './entries.controller.js';
import { EntriesService } from './entries.service.js';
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
  controllers: [OrdersController, EntriesController],
  providers: [OrdersService, EntriesService],
  exports: [OrdersService, EntriesService],
})
export class OrdersModule {}
