import { ApiOperation } from '@nestjs/swagger';
import { ApiZodBody } from '../../docs/apiBody.js';
import { customerSchema } from '../customers/customers.schemas.js';
import { vehicleSchema } from '../vehicles/vehicles.schemas.js';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  CurrentStaff,
  RequirePermission,
  StaffOnly,
} from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { StaffProfile } from '../auth/auth.types.js';
import { OrderSummariesService } from './orderSummaries.service.js';
import {
  existingVehicleSchema,
  orderQuerySchema,
  orderSchema,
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

  @ApiOperation({ summary: 'Listar ordens de serviço' })
  @Get()
  list(@Query({ schema: orderQuerySchema }) query: OrderQuery) {
    return this.summaries.list(query);
  }

  // Declared before ':id', or "trash" would be read as an order id.
  @ApiOperation({ summary: 'Listar as ordens na lixeira' })
  @Get('trash')
  @RequirePermission('order.delete')
  trashed() {
    return this.summaries.trashed();
  }

  @ApiOperation({ summary: 'Ver uma ordem de serviço' })
  @Get(':id')
  detail(@Param('id', IdPipe) id: string, @CurrentStaff() staff: StaffProfile) {
    return this.orders.detail(id, staff.role);
  }

  @ApiOperation({ summary: 'Abrir uma ordem de serviço' })
  @Post()
  @RequirePermission('order.open')
  @ApiZodBody(
    orderSchema.extend(existingVehicleSchema.shape),
    orderSchema.extend(customerSchema.shape).extend(vehicleSchema.shape),
  )
  open(@Body() body: unknown) {
    return this.orders.open(body);
  }

  @ApiOperation({ summary: 'Mandar a ordem para a lixeira' })
  @Delete(':id')
  @RequirePermission('order.delete')
  @HttpCode(204)
  trash(@Param('id', IdPipe) id: string) {
    return this.orders.trash(id);
  }

  @ApiOperation({ summary: 'Restaurar uma ordem da lixeira' })
  @Post('trash/:id/restore')
  @RequirePermission('order.delete')
  @HttpCode(204)
  restore(@Param('id', IdPipe) id: string) {
    return this.orders.restore(id);
  }

  @ApiOperation({ summary: 'Apagar de vez uma ordem da lixeira' })
  @Delete('trash/:id')
  @RequirePermission('order.delete')
  @HttpCode(204)
  purge(@Param('id', IdPipe) id: string) {
    return this.orders.purge(id);
  }

  @ApiOperation({ summary: 'Mudar a etapa da ordem' })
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
