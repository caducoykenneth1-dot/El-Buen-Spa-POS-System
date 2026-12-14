import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CashSessionsService } from './cash-sessions.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { AddCashMovementDto, CloseCashSessionDto, OpenCashSessionDto } from './dto/cash-session-input.dto';

@ApiTags('pos')
@Controller('cash-sessions')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class CashSessionsController {
  constructor(private cashSessionsService: CashSessionsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all cash sessions' })
  async findAll(
    @Query('date') date?: string,
    @Query('status') status?: string,
    @CurrentUser() user?: any,
  ) {
    return this.cashSessionsService.findAll(user.branchId, { date, status });
  }

  @Get('current')
  @ApiOperation({ summary: 'Get current open cash session' })
  async getCurrent(@CurrentUser() user: any) {
    return this.cashSessionsService.getCurrent(user.branchId);
  }

  @Post('open')
  @ApiOperation({ summary: 'Open cash session' })
  async open(@Body() data: OpenCashSessionDto, @CurrentUser() user: any) {
    return this.cashSessionsService.open(user.branchId, user.sub, data);
  }

  @Post(':id/close')
  @ApiOperation({ summary: 'Close cash session' })
  async close(@Param('id') id: string, @Body() data: CloseCashSessionDto, @CurrentUser() user: any) {
    return this.cashSessionsService.close(id, user.branchId, user.sub, data);
  }

  @Post(':id/movements')
  @ApiOperation({ summary: 'Add cash movement' })
  async addMovement(@Param('id') id: string, @Body() data: AddCashMovementDto, @CurrentUser() user: any) {
    return this.cashSessionsService.addMovement(id, user.branchId, data);
  }
}
