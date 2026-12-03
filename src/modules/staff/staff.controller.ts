import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentStaff, RequirePermission } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { StaffProfile } from '../auth/auth.types.js';
import { staffSchema, type StaffInput } from './staff.schemas.js';
import { StaffService } from './staff.service.js';

@Controller('staff')
@RequirePermission('team.manage')
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  list() {
    return this.staff.list();
  }

  @Post()
  create(@Body({ schema: staffSchema }) input: StaffInput) {
    return this.staff.create(input);
  }

  @Patch(':id')
  update(@Param('id', IdPipe) id: string, @Body({ schema: staffSchema }) input: StaffInput) {
    return this.staff.update(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: string, @CurrentStaff() acting: StaffProfile) {
    return this.staff.remove(id, acting.id);
  }
}
