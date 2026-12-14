import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AttendanceCheckInDto, AttendanceScanDto } from './dto/attendance-check-in.dto';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { UpdateAttendanceDto, UpsertAttendanceDto } from './dto/attendance-input.dto';

@ApiTags('attendance')
@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class AttendanceController {
  constructor(private attendanceService: AttendanceService) {}

  @Get()
  @ApiOperation({ summary: 'Get attendance records' })
  async findAll(
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('staffId') staffId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.attendanceService.findAll(user.branchId, { dateFrom, dateTo, staffId });
  }

  @Post()
  @ApiOperation({ summary: 'Upsert attendance record' })
  async upsert(@Body() data: UpsertAttendanceDto, @CurrentUser() user: any) {
    return this.attendanceService.upsert(user.branchId, data);
  }

  @Patch(':id')
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Update an attendance record' })
  async update(@Param('id') id: string, @Body() data: UpdateAttendanceDto, @CurrentUser() user: any) {
    return this.attendanceService.update(id, user.branchId, user.sub, data);
  }

  @Delete(':id')
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Delete an attendance record' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.attendanceService.delete(id, user.branchId, user.sub);
  }

  @Post('clock-in/:staffId')
  @ApiOperation({ summary: 'Clock in staff' })
  async clockIn(@Param('staffId') staffId: string, @CurrentUser() user: any) {
    return this.attendanceService.clockIn(staffId, user.branchId);
  }

  @Post('clock-out/:staffId')
  @ApiOperation({ summary: 'Clock out staff' })
  async clockOut(@Param('staffId') staffId: string, @CurrentUser() user: any) {
    return this.attendanceService.clockOut(staffId, user.branchId);
  }

  @Post('scan')
  @ApiOperation({ summary: 'Clock staff in or out by scanning their QR badge' })
  async scan(@Body() data: AttendanceScanDto, @CurrentUser() user: any) {
    return this.attendanceService.scanBadge(user.branchId, data.employeeCode);
  }

  // Phase 1: New endpoints for shift check-in
  @Post('check-in')
  @ApiOperation({ summary: 'Bulk check-in for shift opening' })
  async checkIn(@Body() data: AttendanceCheckInDto, @CurrentUser() user: any) {
    return this.attendanceService.checkIn(user.branchId, user.sub, data);
  }

  @Get('today')
  @ApiOperation({ summary: "Get today's attendance for all therapists" })
  async getTodayAttendance(@CurrentUser() user: any) {
    return this.attendanceService.getTodayAttendance(user.branchId);
  }

  @Post('auto-create')
  @ApiOperation({ summary: 'Auto-create attendance records for shift open' })
  async autoCreateForShiftOpen(@CurrentUser() user: any) {
    return this.attendanceService.autoCreateAttendanceForShiftOpen(user.branchId);
  }
}
