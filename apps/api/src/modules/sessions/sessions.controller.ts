import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { SessionsService } from './sessions.service';
import { StartSessionDto, TickSessionDto, CompleteSessionDto, WalkInDto, CheckInAppointmentDto } from './dto/start-session.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@ApiTags('Sessions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post('start')
  @ApiOperation({ summary: 'Start a new session for an appointment' })
  async startSession(
    @CurrentUser() user: any,
    @Body() dto: StartSessionDto,
  ) {
    return this.sessionsService.startSession(user.branchId, dto);
  }

  @Patch(':id/tick')
  @ApiOperation({ summary: 'Update session timer (elapsed/overtime)' })
  @ApiParam({ name: 'id', description: 'Session ID' })
  async tickSession(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: TickSessionDto,
  ) {
    return this.sessionsService.tickSession(user.branchId, id, dto);
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Complete a session' })
  @ApiParam({ name: 'id', description: 'Session ID' })
  async completeSession(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: CompleteSessionDto,
  ) {
    return this.sessionsService.completeSession(user.branchId, id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get session by ID' })
  @ApiParam({ name: 'id', description: 'Session ID' })
  async getSession(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    return this.sessionsService.getSession(user.branchId, id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all active sessions' })
  async getActiveSessions(@CurrentUser() user: any) {
    return this.sessionsService.getActiveSessions(user.branchId);
  }

  @Get('staff/:staffId')
  @ApiOperation({ summary: 'Get sessions for a therapist' })
  @ApiParam({ name: 'staffId', description: 'Staff ID' })
  @ApiQuery({ name: 'date', required: false, description: 'Filter by date (ISO string)' })
  async getSessionsByStaff(
    @CurrentUser() user: any,
    @Param('staffId') staffId: string,
    @Query('date') date?: string,
  ) {
    const filterDate = date ? new Date(date) : undefined;
    return this.sessionsService.getSessionsByStaff(user.branchId, staffId, filterDate);
  }

  @Post('walk-in')
  @ApiOperation({ summary: 'Create walk-in: appointment + order + session' })
  async createWalkIn(
    @CurrentUser() user: any,
    @Body() dto: WalkInDto,
  ) {
    return this.sessionsService.createWalkIn(user.branchId, user.sub, dto);
  }

  @Post('appointments/:id/check-in')
  @ApiOperation({ summary: 'Check in a reservation appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  async checkInAppointment(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: CheckInAppointmentDto,
  ) {
    return this.sessionsService.checkInAppointment(user.branchId, id, dto);
  }
}
