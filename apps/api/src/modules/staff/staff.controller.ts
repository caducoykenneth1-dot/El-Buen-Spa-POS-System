import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  AssignStaffServicesDto,
  CreateStaffDto,
  UpdateRotationPositionsDto,
  UpdateStaffDto,
} from './staff-input.dto';

@ApiTags('staff')
@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@ApiBearerAuth()
export class StaffController {
  constructor(private staffService: StaffService) {}

  @Get()
  @ApiOperation({ summary: 'Get all staff' })
  async findAll(
    @Query('search') search: string,
    @Query('role') role: any,
    @Query('status') status: string,
    @Query('page') page: number,
    @Query('limit') limit: number,
    @Query('sortBy') sortBy: string,
    @Query('sortOrder') sortOrder: string,
    @CurrentUser() user: any,
  ) {
    return this.staffService.findAll(user.branchId, { search, role, status, page, limit, sortBy, sortOrder });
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

  @Get(':id/assignments')
  @ApiOperation({ summary: 'Get staff assignments for a date' })
  async getAssignments(@Param('id') id: string, @Query('date') date: string, @CurrentUser() user: any) {
    return this.staffService.getAssignments(id, user.branchId, date);
  }

  @Post()
  @ApiOperation({ summary: 'Create staff' })
  async create(@Body() data: CreateStaffDto, @CurrentUser() user: any) {
    return this.staffService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update staff' })
  async update(@Param('id') id: string, @Body() data: UpdateStaffDto, @CurrentUser() user: any) {
    return this.staffService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate staff member' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.staffService.delete(id, user.branchId);
  }

  @Post(':id/services')
  @ApiOperation({ summary: 'Assign services to staff' })
  async assignServices(@Param('id') id: string, @Body() body: AssignStaffServicesDto, @CurrentUser() user: any) {
    return this.staffService.assignServices(id, user.branchId, body.serviceIds);
  }

  @Patch('rotation-positions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('receptionist')
  @ApiOperation({ summary: 'Update therapist rotation positions' })
  async updateRotationPositions(
    @Body() body: UpdateRotationPositionsDto,
    @CurrentUser() user: any,
  ) {
    return this.staffService.updateRotationPositions(user.branchId, body.updates);
  }

  @Post('reset-rotation')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('receptionist')
  @ApiOperation({ summary: 'Reset therapist rotation to seniority order' })
  async resetRotation(@CurrentUser() user: any) {
    return this.staffService.resetRotationToSeniority(user.branchId);
  }
}
