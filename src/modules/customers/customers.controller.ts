import { ApiOperation } from '@nestjs/swagger';
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  CurrentStaff,
  RequirePermission,
  StaffOnly,
} from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import type { StaffProfile } from '../auth/auth.types.js';
import {
  customerQuerySchema,
  customerSchema,
  customerUpdateSchema,
  type CustomerInput,
  type CustomerQuery,
  type CustomerUpdate,
} from './customers.schemas.js';
import { CustomersService } from './customers.service.js';

@Controller('customers')
@StaffOnly()
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @ApiOperation({ summary: 'Listar clientes' })
  @Get()
  list(@Query({ schema: customerQuerySchema }) { search }: CustomerQuery) {
    return this.customers.list(search);
  }

  @ApiOperation({ summary: 'Ver um cliente' })
  @Get(':id')
  detail(@Param('id', IdPipe) id: string, @CurrentStaff() staff: StaffProfile) {
    return this.customers.detail(id, staff.role);
  }

  @ApiOperation({ summary: 'Cadastrar cliente' })
  @Post()
  @RequirePermission('customers.write')
  create(
    @Body({ schema: customerSchema }) input: CustomerInput,
    @CurrentStaff() staff: StaffProfile,
  ) {
    return this.customers.create(input, staff.role);
  }

  @ApiOperation({ summary: 'Alterar cliente' })
  @Patch(':id')
  @RequirePermission('customers.write')
  update(
    @Param('id', IdPipe) id: string,
    @Body({ schema: customerUpdateSchema }) input: CustomerUpdate,
    @CurrentStaff() staff: StaffProfile,
  ) {
    return this.customers.update(id, input, staff.role);
  }
}
