import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CommissionsService } from './commissions.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { PinApprovalService } from '../../auth/pin-approval.service';
import { UnauthorizedException } from '@nestjs/common';
import {
  CreateCommissionRuleDto,
  CreatePayrollCutoffDto,
  UpdateCommissionRuleDto,
} from './dto/commission-input.dto';
import { IsString, MinLength } from 'class-validator';

class CalculateCommissionDto {
  @IsString()
  @MinLength(1)
  cutoffId: string;
}

@ApiTags('staff')
@Controller('commissions')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class CommissionsController {
  constructor(private commissionsService: CommissionsService, private pinApproval: PinApprovalService) {}

  @Get('rules')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Get commission rules' })
  async findRules(@CurrentUser() user: any) {
    return this.commissionsService.findRules(user.branchId);
  }

  @Post('rules')
  @ApiOperation({ summary: 'Create commission rule' })
  async createRule(@Body() data: CreateCommissionRuleDto, @CurrentUser() user: any) {
    const { approvalId, ...ruleData } = data;
    if (!approvalId) throw new UnauthorizedException('A current PIN approval is required to change commission rules');
    const approverId = await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'COMMISSION_RATE_CHANGE', 'new', ruleData);
    const result = await this.commissionsService.createRule(user.branchId, ruleData);
    await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'COMMISSION_RATE_CHANGE', 'new', { approvalId, after: result });
    return result;
  }

  @Patch('rules/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('receptionist')
  @ApiOperation({ summary: 'Update commission rule' })
  async updateRule(@Param('id') id: string, @Body() data: UpdateCommissionRuleDto, @CurrentUser() user: any) {
    const { approvalId, ...ruleData } = data;
    if (!approvalId) throw new UnauthorizedException('A current PIN approval is required to change commission rules');
    const approverId = await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'COMMISSION_RATE_CHANGE', id, ruleData);
    const result = await this.commissionsService.updateRule(id, user.branchId, ruleData);
    await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'COMMISSION_RATE_CHANGE', id, { approvalId, after: result });
    return result;
  }

  @Get('entries')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Get commission entries' })
  async findEntries(
    @Query('staffId') staffId?: string,
    @Query('cutoffId') cutoffId?: string,
    @Query('status') status?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.commissionsService.findEntries(user.branchId, {
      staffId,
      cutoffId,
      status,
      dateFrom,
      dateTo,
      page,
      limit,
    });
  }

  @Get('summary')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Get commission totals' })
  async getSummary(
    @Query('staffId') staffId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @CurrentUser() user?: any,
  ) {
    return this.commissionsService.getSummary(user.branchId, { staffId, dateFrom, dateTo });
  }

  @Post('calculate')
  @ApiOperation({ summary: 'Calculate commissions for cutoff' })
  async calculate(@Body() body: CalculateCommissionDto, @CurrentUser() user: any) {
    return this.commissionsService.calculateCommissions(body.cutoffId, user.branchId);
  }

  @Get('cutoffs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Get payroll cutoffs' })
  async findCutoffs(
    @Query('status') status: string,
    @Query('page') page: number,
    @Query('limit') limit: number,
    @CurrentUser() user: any,
  ) {
    return this.commissionsService.findCutoffs(user.branchId, { status, page, limit });
  }

  @Post('cutoffs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Create payroll cutoff' })
  async createCutoff(@Body() data: CreatePayrollCutoffDto, @CurrentUser() user: any) {
    return this.commissionsService.createCutoff(user.branchId, data);
  }

  @Post('cutoffs/:id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Approve cutoff' })
  async approveCutoff(@Param('id') id: string, @CurrentUser() user: any) {
    return this.commissionsService.approveCutoff(id, user.branchId, user.sub);
  }

  @Post('cutoffs/:id/pay')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Pay cutoff' })
  async payCutoff(@Param('id') id: string, @CurrentUser() user: any) {
    return this.commissionsService.payCutoff(id, user.branchId, user.sub);
  }
}
