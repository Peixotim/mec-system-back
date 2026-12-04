import { Body, Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import { acceptSchema, type AcceptInput } from '../inspections/inspections.schemas.js';
import { InspectionsService } from '../inspections/inspections.service.js';
import { sendPhoto } from '../photos/sendPhoto.js';
import { ClientService } from './client.service.js';
import { clientInspection } from './clientInspection.js';

// As on the tracking page, the token in the address is the credential.
@Controller('track/:token/inspection')
@Public()
export class TrackInspectionController {
  constructor(
    private readonly client: ClientService,
    private readonly inspections: InspectionsService,
  ) {}

  @ApiOperation({ summary: 'Ver a vistoria pelo link de acompanhamento' })
  @Get()
  async read(@Param('token') token: string) {
    const { id } = await this.client.trackedOrder(token);
    return clientInspection(await this.inspections.find(id), `/api/track/${token}/inspection`);
  }

  @ApiOperation({ summary: 'Ver uma foto da vistoria pelo link' })
  @Get('photos/:photoId')
  async photo(
    @Param('token') token: string,
    @Param('photoId', IdPipe) photoId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { id } = await this.client.trackedOrder(token);
    return sendPhoto(response, await this.inspections.photo(id, photoId));
  }

  @ApiOperation({ summary: 'Confirmar pelo link que o carro chegou assim' })
  @Post('confirm')
  @HttpCode(204)
  async confirm(@Param('token') token: string, @Body({ schema: acceptSchema }) input: AcceptInput) {
    const { id } = await this.client.trackedOrder(token);
    await this.inspections.confirm(id, input);
  }
}
