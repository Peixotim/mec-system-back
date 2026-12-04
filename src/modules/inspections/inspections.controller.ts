import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Res,
  UploadedFile,
} from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { Response } from 'express';
import { RequirePermission, StaffOnly } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import { parse } from '../../common/validation/parse.js';
import { ApiFileForm } from '../../docs/apiBody.js';
import { PhotoUpload, SignatureUpload } from '../photos/photoUpload.js';
import { sendPhoto } from '../photos/sendPhoto.js';
import { photoViews } from './inspection.types.js';
import {
  acceptSchema,
  checklistSchema,
  damageSchema,
  deliverySchema,
  inspectionPhotoSchema,
  receiverSchema,
  type ChecklistInput,
  type DamageInput,
  type DeliveryInput,
} from './inspections.schemas.js';
import { InspectionsService } from './inspections.service.js';
import { inspectionView } from './inspections.view.js';

type Upload = { buffer: Buffer };

@Controller('orders/:id/inspection')
@StaffOnly()
export class InspectionsController {
  constructor(private readonly inspections: InspectionsService) {}

  @ApiOperation({ summary: 'Ver a vistoria da ordem' })
  @Get()
  async read(@Param('id', IdPipe) id: string) {
    const inspection = await this.inspections.find(id);
    const base = `/api/orders/${id}/inspection`;
    return { inspection: inspection && inspectionView(inspection, base, true) };
  }

  @ApiOperation({ summary: 'Salvar o checklist de entrada' })
  @Put()
  @RequirePermission('inspection.write')
  save(@Param('id', IdPipe) id: string, @Body({ schema: checklistSchema }) input: ChecklistInput) {
    return this.inspections.save(id, input);
  }

  @ApiOperation({ summary: 'Anotar uma avaria' })
  @Post('damages')
  @RequirePermission('inspection.write')
  addDamage(@Param('id', IdPipe) id: string, @Body({ schema: damageSchema }) input: DamageInput) {
    return this.inspections.addDamage(id, input);
  }

  @ApiOperation({ summary: 'Remover uma avaria e as fotos dela' })
  @Delete('damages/:damageId')
  @RequirePermission('inspection.write')
  @HttpCode(204)
  removeDamage(@Param('id', IdPipe) id: string, @Param('damageId', IdPipe) damageId: string) {
    return this.inspections.removeDamage(id, damageId);
  }

  @ApiOperation({ summary: 'Enviar uma foto da vistoria' })
  @Post('photos')
  @RequirePermission('inspection.write')
  @PhotoUpload(2)
  @ApiFileForm('photo', {
    view: { type: 'string', enum: [...photoViews] },
    damageId: { type: 'string', format: 'uuid' },
  })
  addPhoto(@Param('id', IdPipe) id: string, @Body() body: unknown, @UploadedFile() photo?: Upload) {
    return this.inspections.addPhoto(id, parse(inspectionPhotoSchema, body), photo?.buffer);
  }

  @ApiOperation({ summary: 'Remover uma foto da vistoria' })
  @Delete('photos/:photoId')
  @RequirePermission('inspection.write')
  @HttpCode(204)
  removePhoto(@Param('id', IdPipe) id: string, @Param('photoId', IdPipe) photoId: string) {
    return this.inspections.removePhoto(id, photoId);
  }

  @ApiOperation({ summary: 'Ver uma foto da vistoria' })
  @Get('photos/:photoId')
  async photo(
    @Param('id', IdPipe) id: string,
    @Param('photoId', IdPipe) photoId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return sendPhoto(response, await this.inspections.photo(id, photoId));
  }

  @ApiOperation({ summary: 'Colher a assinatura do cliente na entrada' })
  @Post('signature')
  @RequirePermission('inspection.write')
  @HttpCode(204)
  @SignatureUpload()
  @ApiFileForm('signature', { name: { type: 'string' }, revision: { type: 'integer' } })
  sign(@Param('id', IdPipe) id: string, @Body() body: unknown, @UploadedFile() file?: Upload) {
    return this.inspections.sign(id, parse(acceptSchema, body), file?.buffer);
  }

  @ApiOperation({ summary: 'Ver a assinatura da entrada' })
  @Get('signature')
  async signature(@Param('id', IdPipe) id: string, @Res({ passthrough: true }) response: Response) {
    return sendPhoto(response, await this.inspections.signature(id, 'intake'));
  }

  @ApiOperation({ summary: 'Salvar a conferência de entrega' })
  @Put('delivery')
  @RequirePermission('inspection.write')
  @HttpCode(204)
  saveDelivery(
    @Param('id', IdPipe) id: string,
    @Body({ schema: deliverySchema }) input: DeliveryInput,
  ) {
    return this.inspections.saveDelivery(id, input);
  }

  @ApiOperation({ summary: 'Colher a assinatura de quem recebe o carro' })
  @Post('delivery/signature')
  @RequirePermission('inspection.write')
  @HttpCode(204)
  @SignatureUpload()
  @ApiFileForm('signature', { name: { type: 'string' } })
  signDelivery(
    @Param('id', IdPipe) id: string,
    @Body() body: unknown,
    @UploadedFile() file?: Upload,
  ) {
    const { name } = parse(receiverSchema, body);
    return this.inspections.signDelivery(id, name, file?.buffer);
  }

  @ApiOperation({ summary: 'Ver a assinatura da entrega' })
  @Get('delivery/signature')
  async deliverySignature(
    @Param('id', IdPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return sendPhoto(response, await this.inspections.signature(id, 'delivery'));
  }
}
