import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../../common/access/access.decorators.js';
import { ClientService } from './client.service.js';
import { toClientOrder } from './clientView.js';

// The unguessable token in the address is the credential here.
@Controller('track')
@Public()
export class TrackController {
  constructor(private readonly client: ClientService) {}

  @Get(':token')
  async order(@Param('token') token: string) {
    const order = await this.client.trackedOrder(token);
    return toClientOrder(
      order,
      order.vehicle,
      (photoId) => `/api/track/${token}/photos/${photoId}`,
    );
  }
}
