import { Body, Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { RequirePermission } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import { EntriesService } from './entries.service.js';
import { entrySchema, type EntryInput } from './orders.schemas.js';

@Controller('orders/:id/entries')
@RequirePermission('service.write')
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  @Post()
  add(@Param('id', IdPipe) id: string, @Body({ schema: entrySchema }) input: EntryInput) {
    return this.entries.add(id, input);
  }

  @Delete(':entryId')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: string, @Param('entryId', IdPipe) entryId: string) {
    return this.entries.remove(id, entryId);
  }
}
