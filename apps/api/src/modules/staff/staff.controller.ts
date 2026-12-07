import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('staff')
@Controller('staff')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class StaffController {
  constructor(private staffService: StaffService) {}

  @Get()
  @ApiOperation({ summary: 'Get all staff' })
  async findAll(@CurrentUser() user: any) {
    return this.staffService.findAll(user.branchId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get staff by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.staffService.findById(id, user.branchId);
  }

  @Get(':id/schedule')
  @ApiOperation({ summary: 'Get staff schedule for date' })
  async getSchedule(@Param('id') id: string, @Query('date') date: string, @CurrentUser() user: any) {
    return this.staffService.getSchedule(id, user.branchId, new Date(date));
  }

  @Post()
  @ApiOperation({ summary: 'Create staff' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    return this.staffService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update staff' })
  async update(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.staffService.update(id, user.branchId, data);
  }

  @Post(':id/services')
  @ApiOperation({ summary: 'Assign services to staff' })
  async assignServices(@Param('id') id: string, @Body() body: { serviceIds: string[] }, @CurrentUser() user: any) {
    return this.staffService.assignServices(id, user.branchId, body.serviceIds);
  }
}