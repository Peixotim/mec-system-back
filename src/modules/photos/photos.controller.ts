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
import { photoSchema, type PhotoInput } from './photos.schemas.js';
import { PhotosService } from './photos.service.js';
import { PhotoUpload } from './photoUpload.js';
import { sendPhoto } from './sendPhoto.js';

@Controller('orders/:id')
@StaffOnly()
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post('entries/:entryId/photos')
  @RequirePermission('service.write')
  @PhotoUpload()
  add(
    @Param('id', IdPipe) id: string,
    @Param('entryId', IdPipe) entryId: string,
    @Body({ schema: photoSchema }) { kind }: PhotoInput,
    @UploadedFile() photo?: { buffer: Buffer },
  ) {
    return this.photos.add(id, entryId, kind, photo?.buffer);
  }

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

  @Get('photos/:photoId')
  async read(
    @Param('id', IdPipe) id: string,
    @Param('photoId', IdPipe) photoId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return sendPhoto(response, await this.photos.ofOrder(id, photoId));
  }
}
