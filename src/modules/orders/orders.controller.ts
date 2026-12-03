import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  CurrentStaff,
  RequirePermission,
  StaffOnly,
} from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { StaffProfile } from '../auth/auth.types.js';
import { OrderSummariesService } from './orderSummaries.service.js';
import {
  orderQuerySchema,
  statusChangeSchema,
  type OrderQuery,
  type StatusChange,
} from './orders.schemas.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
@StaffOnly()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly summaries: OrderSummariesService,
  ) {}

  @Get()
  list(@Query({ schema: orderQuerySchema }) query: OrderQuery) {
    return this.summaries.list(query);
  }

  @Get(':id')
  detail(@Param('id', IdPipe) id: string, @CurrentStaff() staff: StaffProfile) {
    return this.orders.detail(id, staff.role);
  }

  @Post()
  @RequirePermission('order.open')
  open(@Body() body: unknown) {
    return this.orders.open(body);
  }

  @Patch(':id/status')
  @RequirePermission('status.change')
  @HttpCode(204)
  setStatus(
    @Param('id', IdPipe) id: string,
    @Body({ schema: statusChangeSchema }) change: StatusChange,
  ) {
    return this.orders.setStatus(id, change);
  }
}
