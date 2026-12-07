import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AttendanceCheckInDto } from './dto/attendance-check-in.dto';

@ApiTags('attendance')
@Controller('attendance')
@UseGuards(JwtAuthGuard)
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
  async upsert(@Body() data: any, @CurrentUser() user: any) {
    return this.attendanceService.upsert(user.branchId, data);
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