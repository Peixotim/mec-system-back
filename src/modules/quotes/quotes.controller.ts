import { ApiOperation } from '@nestjs/swagger';
import { Body, Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentStaff, RequirePermission } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { StaffProfile } from '../auth/auth.types.js';
import { itemSchema, type ItemInput } from './quotes.schemas.js';
import { QuotesService } from './quotes.service.js';

@Controller('orders/:id/items')
@RequirePermission('quote.write')
export class QuotesController {
  constructor(private readonly quotes: QuotesService) {}

  @ApiOperation({ summary: 'Adicionar item ao orçamento' })
  @Post()
  add(
    @Param('id', IdPipe) id: string,
    @Body({ schema: itemSchema }) input: ItemInput,
    @CurrentStaff() staff: StaffProfile,
  ) {
    return this.quotes.add(id, input, staff.role);
  }

  @ApiOperation({ summary: 'Remover item do orçamento' })
  @Delete(':itemId')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: string, @Param('itemId', IdPipe) itemId: string) {
    return this.quotes.remove(id, itemId);
  }
}
