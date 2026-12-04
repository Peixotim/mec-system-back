import { ApiBody, ApiConsumes, ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Res,
  UploadedFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { RequirePermission, StaffOnly } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import { parse } from '../../common/validation/parse.js';
import { photoKinds } from './photo.entity.js';
import { photoSchema } from './photos.schemas.js';
import { PhotosService } from './photos.service.js';
import { PhotoUpload } from './photoUpload.js';
import { sendPhoto } from './sendPhoto.js';

@Controller('orders/:id')
@StaffOnly()
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @ApiOperation({ summary: 'Enviar uma foto do serviço' })
  @Post('entries/:entryId/photos')
  @RequirePermission('service.write')
  @PhotoUpload()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo', 'kind'],
      properties: {
        photo: { type: 'string', format: 'binary' },
        kind: { type: 'string', enum: [...photoKinds] },
      },
    },
  })
  add(
    @Param('id', IdPipe) id: string,
    @Param('entryId', IdPipe) entryId: string,
    @Body() body: unknown,
    @UploadedFile() photo?: { buffer: Buffer },
  ) {
    // Read by hand: a reflected schema would hide the file from the documentation.
    const { kind } = parse(photoSchema, body);
    return this.photos.add(id, entryId, kind, photo?.buffer);
  }

  @ApiOperation({ summary: 'Remover uma foto' })
  @Delete('entries/:entryId/photos/:photoId')
  @RequirePermission('service.write')
  @HttpCode(204)
  remove(
    @Param('id', IdPipe) id: string,
    @Param('entryId', IdPipe) entryId: string,
    @Param('photoId', IdPipe) photoId: string,
  ) {
    return this.photos.remove(id, entryId, photoId);
  }

  @ApiOperation({ summary: 'Ver uma foto' })
  @Get('photos/:photoId')
  async read(
    @Param('id', IdPipe) id: string,
    @Param('photoId', IdPipe) photoId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return sendPhoto(response, await this.photos.ofOrder(id, photoId));
  }
}
