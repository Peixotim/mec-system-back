import { Controller, Get, Param } from '@nestjs/common';
import { CurrentCustomer, CustomerOnly } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { CustomerProfile } from '../auth/auth.types.js';
import { ClientService } from './client.service.js';
import { toClientOrder } from './clientView.js';

@Controller('me/orders')
@CustomerOnly()
export class MeController {
  constructor(private readonly client: ClientService) {}

  @Get()
  overview(@CurrentCustomer() customer: CustomerProfile) {
    return this.client.overview(customer.id);
  }

  @Get(':id')
  async order(@Param('id', IdPipe) id: string, @CurrentCustomer() customer: CustomerProfile) {
    const order = await this.client.ownedOrder(customer.id, id);
    return toClientOrder(
      order,
      order.vehicle,
      (photoId) => `/api/me/orders/${id}/photos/${photoId}`,
    );
  }
}
