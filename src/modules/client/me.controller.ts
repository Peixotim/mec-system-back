import { ApiOperation } from '@nestjs/swagger';
import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentCustomer, CustomerOnly } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { CustomerProfile } from '../auth/auth.types.js';
import { PhotosService } from '../photos/photos.service.js';
import { sendPhoto } from '../photos/sendPhoto.js';
import { ClientService } from './client.service.js';
import { findPhoto, toClientOrder } from './clientView.js';

@Controller('me/orders')
@CustomerOnly()
export class MeController {
  constructor(
    private readonly client: ClientService,
    private readonly photos: PhotosService,
  ) {}

  @ApiOperation({ summary: 'Ver os próprios carros e ordens' })
  @Get()
  overview(@CurrentCustomer() customer: CustomerProfile) {
    return this.client.overview(customer.id);
  }

  @ApiOperation({ summary: 'Abrir uma ordem própria' })
  @Get(':id')
  async order(@Param('id', IdPipe) id: string, @CurrentCustomer() customer: CustomerProfile) {
    const order = await this.client.ownedOrder(customer.id, id);
    return toClientOrder(
      order,
      order.vehicle,
      (photoId) => `/api/me/orders/${id}/photos/${photoId}`,
    );
  }

  @ApiOperation({ summary: 'Ver uma foto de uma ordem própria' })
  @Get(':id/photos/:photoId')
  async photo(
    @Param('id', IdPipe) id: string,
    @Param('photoId', IdPipe) photoId: string,
    @CurrentCustomer() customer: CustomerProfile,
    @Res({ passthrough: true }) response: Response,
  ) {
    const order = await this.client.ownedOrder(customer.id, id);
    return sendPhoto(response, await this.photos.file(findPhoto(order, photoId)));
  }
}
