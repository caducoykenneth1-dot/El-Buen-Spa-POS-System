import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@ApiTags('reports')
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@ApiBearerAuth()
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get dashboard report' })
  @ApiQuery({ name: 'date', required: false })
  async getDashboard(@Query('date') date?: string, @CurrentUser() user?: any) {
    return this.reportsService.getDashboard(user.branchId, date ? new Date(date) : new Date());
  }

  @Get('sales')
  @ApiOperation({ summary: 'Get sales report' })
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  async getSalesReport(@Query('from') from: string, @Query('to') to: string, @CurrentUser() user: any) {
    return this.reportsService.getSalesReport(user.branchId, { from: new Date(from), to: new Date(to) });
  }

  @Get('utilization')
  @ApiOperation({ summary: 'Get utilization report' })
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  async getUtilizationReport(@Query('from') from: string, @Query('to') to: string, @CurrentUser() user: any) {
    return this.reportsService.getUtilizationReport(user.branchId, { from: new Date(from), to: new Date(to) });
  }

  @Get('commissions')
  @ApiOperation({ summary: 'Get commission report' })
  @ApiQuery({ name: 'cutoffId', required: true })
  async getCommissionReport(@Query('cutoffId') cutoffId: string, @CurrentUser() user: any) {
    return this.reportsService.getCommissionReport(user.branchId, cutoffId);
  }
}
