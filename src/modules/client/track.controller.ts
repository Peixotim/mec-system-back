import { ApiOperation } from '@nestjs/swagger';
import { Body, Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import { PhotosService } from '../photos/photos.service.js';
import { sendPhoto } from '../photos/sendPhoto.js';
import { approvalSchema, type ApprovalInput } from '../quotes/quotes.schemas.js';
import { QuotesService } from '../quotes/quotes.service.js';
import { ClientService } from './client.service.js';
import { findPhoto, toClientOrder } from './clientView.js';

// The unguessable token in the address is the credential here.
@Controller('track')
@Public()
export class TrackController {
  constructor(
    private readonly client: ClientService,
    private readonly photos: PhotosService,
    private readonly quotes: QuotesService,
  ) {}

  @ApiOperation({ summary: 'Acompanhar uma ordem pelo link' })
  @Get(':token')
  async order(@Param('token') token: string) {
    const order = await this.client.trackedOrder(token);
    return toClientOrder(
      order,
      order.vehicle,
      (photoId) => `/api/track/${token}/photos/${photoId}`,
    );
  }

  @ApiOperation({ summary: 'Aprovar o orçamento pelo link' })
  @Post(':token/quote/approve')
  @HttpCode(204)
  async approveQuote(
    @Param('token') token: string,
    @Body({ schema: approvalSchema }) input: ApprovalInput,
  ) {
    const { id } = await this.client.trackedOrder(token);
    await this.quotes.approve(id, input);
  }

  @ApiOperation({ summary: 'Ver uma foto pelo link de acompanhamento' })
  @Get(':token/photos/:photoId')
  async photo(
    @Param('token') token: string,
    @Param('photoId', IdPipe) photoId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const order = await this.client.trackedOrder(token);
    return sendPhoto(response, await this.photos.file(findPhoto(order, photoId)));
  }
}
