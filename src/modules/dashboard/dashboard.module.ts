import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ServiceOrder])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
