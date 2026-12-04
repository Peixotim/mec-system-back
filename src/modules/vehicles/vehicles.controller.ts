import { ApiOperation } from '@nestjs/swagger';
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { RequirePermission, StaffOnly } from '../../common/access/access.decorators.js';
import { IdPipe } from '../../common/validation/id.pipe.js';
import {
  newVehicleSchema,
  vehicleQuerySchema,
  vehicleSchema,
  type NewVehicleInput,
  type VehicleInput,
  type VehicleQuery,
} from './vehicles.schemas.js';
import { VehiclesService } from './vehicles.service.js';

@Controller('vehicles')
@StaffOnly()
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @ApiOperation({ summary: 'Listar veículos' })
  @Get()
  list(@Query({ schema: vehicleQuerySchema }) query: VehicleQuery) {
    return this.vehicles.list(query);
  }

  @ApiOperation({ summary: 'Ver um veículo' })
  @Get(':id')
  detail(@Param('id', IdPipe) id: string) {
    return this.vehicles.detail(id);
  }

  @ApiOperation({ summary: 'Cadastrar veículo' })
  @Post()
  @RequirePermission('customers.write')
  create(@Body({ schema: newVehicleSchema }) input: NewVehicleInput) {
    return this.vehicles.create(input);
  }

  @ApiOperation({ summary: 'Alterar veículo' })
  @Patch(':id')
  @RequirePermission('customers.write')
  update(@Param('id', IdPipe) id: string, @Body({ schema: vehicleSchema }) input: VehicleInput) {
    return this.vehicles.update(id, input);
  }
}
