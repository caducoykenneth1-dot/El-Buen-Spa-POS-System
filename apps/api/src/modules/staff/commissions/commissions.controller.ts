import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CommissionsService } from './commissions.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';

@ApiTags('staff')
@Controller('commissions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CommissionsController {
  constructor(private commissionsService: CommissionsService) {}

  @Get('rules')
  @ApiOperation({ summary: 'Get commission rules' })
  async findRules(@CurrentUser() user: any) {
    return this.commissionsService.findRules(user.branchId);
  }

  @Post('rules')
  @ApiOperation({ summary: 'Create commission rule' })
  async createRule(@Body() data: any, @CurrentUser() user: any) {
    return this.commissionsService.createRule(user.branchId, data);
  }

  @Patch('rules/:id')
  @ApiOperation({ summary: 'Update commission rule' })
  async updateRule(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.commissionsService.updateRule(id, user.branchId, data);
  }

  @Get('entries')
  @ApiOperation({ summary: 'Get commission entries' })
  async findEntries(
    @Query('staffId') staffId?: string,
    @Query('cutoffId') cutoffId?: string,
    @Query('status') status?: string,
    @CurrentUser() user?: any,
  ) {
    return this.commissionsService.findEntries(user.branchId, { staffId, cutoffId, status });
  }

  @Post('calculate')
  @ApiOperation({ summary: 'Calculate commissions for cutoff' })
  async calculate(@Body() body: { cutoffId: string }, @CurrentUser() user: any) {
    return this.commissionsService.calculateCommissions(body.cutoffId, user.branchId);
  }

  @Get('cutoffs')
  @ApiOperation({ summary: 'Get payroll cutoffs' })
  async findCutoffs(@CurrentUser() user: any) {
    return this.commissionsService.findCutoffs(user.branchId);
  }

  @Post('cutoffs')
  @ApiOperation({ summary: 'Create payroll cutoff' })
  async createCutoff(@Body() data: any, @CurrentUser() user: any) {
    return this.commissionsService.createCutoff(user.branchId, data);
  }

  @Post('cutoffs/:id/approve')
  @ApiOperation({ summary: 'Approve cutoff' })
  async approveCutoff(@Param('id') id: string, @CurrentUser() user: any) {
    return this.commissionsService.approveCutoff(id, user.branchId, user.sub);
  }

  @Post('cutoffs/:id/pay')
  @ApiOperation({ summary: 'Pay cutoff' })
  async payCutoff(@Param('id') id: string, @CurrentUser() user: any) {
    return this.commissionsService.payCutoff(id, user.branchId, user.sub);
  }
}