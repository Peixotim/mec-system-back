import { Body, Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentCustomer, CustomerOnly } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { CustomerProfile } from '../auth/auth.types.js';
import { acceptSchema, type AcceptInput } from '../inspections/inspections.schemas.js';
import { InspectionsService } from '../inspections/inspections.service.js';
import { sendPhoto } from '../photos/sendPhoto.js';
import { ClientService } from './client.service.js';
import { clientInspection } from './clientInspection.js';

@Controller('me/orders/:id/inspection')
@CustomerOnly()
export class MyInspectionController {
  constructor(
    private readonly client: ClientService,
    private readonly inspections: InspectionsService,
  ) {}

  @ApiOperation({ summary: 'Ver a vistoria de uma ordem própria' })
  @Get()
  async read(@Param('id', IdPipe) id: string, @CurrentCustomer() customer: CustomerProfile) {
    await this.client.ownedOrder(customer.id, id);
    return clientInspection(await this.inspections.find(id), `/api/me/orders/${id}/inspection`);
  }

  @ApiOperation({ summary: 'Ver uma foto da vistoria própria' })
  @Get('photos/:photoId')
  async photo(
    @Param('id', IdPipe) id: string,
    @Param('photoId', IdPipe) photoId: string,
    @CurrentCustomer() customer: CustomerProfile,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.client.ownedOrder(customer.id, id);
    return sendPhoto(response, await this.inspections.photo(id, photoId));
  }

  @ApiOperation({ summary: 'Confirmar que o carro chegou assim' })
  @Post('confirm')
  @HttpCode(204)
  async confirm(
    @Param('id', IdPipe) id: string,
    @CurrentCustomer() customer: CustomerProfile,
    @Body({ schema: acceptSchema }) input: AcceptInput,
  ) {
    await this.client.ownedOrder(customer.id, id);
    await this.inspections.confirm(id, input);
  }
}
