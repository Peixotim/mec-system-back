import { ApiOperation } from '@nestjs/swagger';
import { Controller, Get } from '@nestjs/common';
import { CurrentStaff, StaffOnly } from '../../common/access/access.decorators.js';
import type { StaffProfile } from '../auth/auth.types.js';
import { DashboardService } from './dashboard.service.js';

@Controller('dashboard')
@StaffOnly()
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @ApiOperation({ summary: 'Ver os números da oficina' })
  @Get()
  overview(@CurrentStaff() staff: StaffProfile) {
    return this.dashboard.overview(staff.role);
  }
}
