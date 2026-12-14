import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AppointmentsService } from './appointments.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CancelAppointmentDto,
  CreateAppointmentDto,
  UpdateAppointmentDto,
  UpdateAppointmentStatusDto,
} from './dto/appointment-input.dto';

@ApiTags('appointments')
@Controller('appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class AppointmentsController {
  constructor(private appointmentsService: AppointmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all appointments' })
  @ApiQuery({ name: 'date', required: false })
  @ApiQuery({ name: 'startDate', required: false, description: 'Inclusive ISO date-time range start' })
  @ApiQuery({ name: 'endDate', required: false, description: 'Exclusive ISO date-time range end' })
  @ApiQuery({ name: 'staffId', required: false })
  @ApiQuery({ name: 'roomId', required: false })
  @ApiQuery({ name: 'clientId', required: false })
  @ApiQuery({ name: 'status', required: false })
  async findAll(
    @Query('date') date?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('staffId') staffId?: string,
    @Query('roomId') roomId?: string,
    @Query('clientId') clientId?: string,
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.appointmentsService.findAll(user.branchId, { date, startDate, endDate, staffId, roomId, clientId, status, page, limit });
  }

  @Get('availability')
  @ApiOperation({ summary: 'Get available time slots' })
  @ApiQuery({ name: 'date', required: true })
  @ApiQuery({ name: 'serviceId', required: true })
  @ApiQuery({ name: 'staffId', required: false })
  @ApiQuery({ name: 'roomId', required: false })
  async getAvailability(
    @Query('date') date: string,
    @Query('serviceId') serviceId: string,
    @Query('staffId') staffId?: string,
    @Query('roomId') roomId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.appointmentsService.getAvailability(user.branchId, date, serviceId, staffId, roomId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get appointment by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.appointmentsService.findById(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create appointment' })
  async create(@Body() data: CreateAppointmentDto, @CurrentUser() user: any) {
    return this.appointmentsService.create(user.branchId, user.sub, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Reschedule or update a booked appointment' })
  async update(@Param('id') id: string, @Body() data: UpdateAppointmentDto, @CurrentUser() user: any) {
    return this.appointmentsService.update(id, user.branchId, data);
  }

  @Post(':id/status')
  @ApiOperation({ summary: 'Update appointment status' })
  async updateStatus(@Param('id') id: string, @Body() body: UpdateAppointmentStatusDto, @CurrentUser() user: any) {
    return this.appointmentsService.updateStatus(id, user.branchId, user.sub, body.status, body.reason);
  }

  @Post(':id/check-in')
  @ApiOperation({ summary: 'Check in appointment' })
  async checkIn(@Param('id') id: string, @CurrentUser() user: any) {
    return this.appointmentsService.checkIn(id, user.branchId, user.sub);
  }

  @Post(':id/start-service')
  @ApiOperation({ summary: 'Start service' })
  async startService(@Param('id') id: string, @CurrentUser() user: any) {
    return this.appointmentsService.startService(id, user.branchId, user.sub);
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Complete appointment' })
  async complete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.appointmentsService.complete(id, user.branchId, user.sub);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel appointment' })
  async cancel(@Param('id') id: string, @Body() body: CancelAppointmentDto, @CurrentUser() user: any) {
    return this.appointmentsService.cancel(id, user.branchId, user.sub, body.reason);
  }

  @Post(':id/no-show')
  @ApiOperation({ summary: 'Mark as no-show' })
  async noShow(@Param('id') id: string, @CurrentUser() user: any) {
    return this.appointmentsService.noShow(id, user.branchId, user.sub);
  }
}
