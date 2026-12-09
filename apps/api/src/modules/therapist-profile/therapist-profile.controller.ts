import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { TherapistProfileService } from './therapist-profile.service';
import {
  CreateIncidentDto,
  GeneratePayslipDto,
  TherapistCommissionOverrideDto,
  PeriodPresetDto,
} from './dto/therapist-profile.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PinApprovalService } from '../auth/pin-approval.service';

@ApiTags('Therapist Profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@Controller('therapists')
export class TherapistProfileController {
  constructor(
    private readonly therapistProfileService: TherapistProfileService,
    private readonly pinApproval: PinApprovalService,
  ) {}

  @Get(':id/profile')
  @ApiOperation({ summary: 'Get complete therapist profile with attendance, incidents, sessions, commissions, appointments, and performance' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false, description: 'Custom start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'to', required: false, description: 'Custom end date (YYYY-MM-DD)' })
  async getProfile(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    return this.therapistProfileService.getProfile(branchId, id, query);
  }

  @Get(':id/attendance')
  @ApiOperation({ summary: 'Get therapist attendance records with summary' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async getAttendance(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    const range = this.therapistProfileService.parseDateRange(query);
    return this.therapistProfileService.getAttendance(branchId, id, range);
  }

  @Get(':id/incidents')
  @ApiOperation({ summary: 'Get all therapist incidents (workplace incident log)' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  async getIncidents(
    @Param('id') id: string,
    @CurrentUser('branchId') branchId: string,
  ) {
    return this.therapistProfileService.getIncidentsList(branchId, id);
  }

  @Post(':id/incidents')
  @ApiOperation({ summary: 'Create a new workplace incident' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  async createIncident(
    @Param('id') id: string,
    @Body() dto: CreateIncidentDto,
    @CurrentUser('branchId') branchId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.therapistProfileService.createIncident(branchId, id, userId, dto);
  }

  @Get(':id/sessions')
  @ApiOperation({ summary: 'Get therapist session history with summary' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async getSessions(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    const range = this.therapistProfileService.parseDateRange(query);
    return this.therapistProfileService.getSessions(branchId, id, range);
  }

  @Get(':id/commissions')
  @ApiOperation({ summary: 'Get therapist commission entries with status breakdown' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async getCommissions(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    const range = this.therapistProfileService.parseDateRange(query);
    return this.therapistProfileService.getCommissions(branchId, id, range);
  }

  @Get(':id/appointments')
  @ApiOperation({ summary: 'Get therapist appointment history with status breakdown' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async getAppointments(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    const range = this.therapistProfileService.parseDateRange(query);
    return this.therapistProfileService.getAppointments(branchId, id, range);
  }

  @Get(':id/performance')
  @ApiOperation({ summary: 'Get therapist performance metrics with period comparison' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async getPerformance(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    const current = this.therapistProfileService.parseDateRange(query);
    const previous = this.therapistProfileService.getPreviousPeriod(current);
    return this.therapistProfileService.calculatePerformance(branchId, id, current, previous);
  }

  @Get(':id/ai-summary')
  @ApiOperation({ summary: 'Get AI-generated therapist performance summary' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'preset', required: false, enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async getAiSummary(
    @Param('id') id: string,
    @Query() query: PeriodPresetDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    const profile = await this.therapistProfileService.getProfile(branchId, id, query);

    // TODO: Integrate with actual AI service
    // For now, generate a structured summary based on data
    const { staff, attendance, incidents, sessions, commissions, performance } = profile;

    const summary = {
      therapist: staff.fullName,
      period: query.preset || 'custom',
      overview: this.generateOverview(staff, attendance, sessions, commissions),
      strengths: this.identifyStrengths(attendance, sessions, commissions, incidents),
      areasForImprovement: this.identifyAreasForImprovement(attendance, sessions, commissions, incidents),
      recommendations: this.generateRecommendations(performance, incidents),
      keyMetrics: {
        attendanceRate: attendance.summary.totalDays > 0
          ? Math.round((attendance.summary.present / attendance.summary.totalDays) * 100)
          : 0,
        completedSessions: sessions.summary.completed,
        totalHours: Math.round(sessions.summary.totalHours * 10) / 10,
        overtimeHours: Math.round(sessions.summary.overtimeHours * 10) / 10,
        commissionEarnings: commissions.byStatus.APPROVED + commissions.byStatus.PAID,
        incidentsCount: incidents.byType.MISHAP + incidents.byType.COMPLAINT,
        commendationsCount: incidents.byType.COMMENDATION,
      },
      generatedAt: new Date().toISOString(),
    };

    return summary;
  }

  private generateOverview(staff: any, attendance: any, sessions: any, commissions: any): string {
    const attendRate = attendance.summary.totalDays > 0
      ? (attendance.summary.present / attendance.summary.totalDays) * 100
      : 0;

    return `${staff.fullName} (${staff.employeeCode}) completed ${sessions.summary.completed} sessions totaling ${Math.round(sessions.summary.totalHours * 10) / 10} hours this period with ${attendRate.toFixed(0)}% attendance. Commission earnings: ₱${((commissions.byStatus.APPROVED + commissions.byStatus.PAID) / 100).toLocaleString()}.`;
  }

  private identifyStrengths(attendance: any, sessions: any, commissions: any, incidents: any): string[] {
    const strengths: string[] = [];
    const attendRate = attendance.summary.totalDays > 0
      ? (attendance.summary.present / attendance.summary.totalDays) * 100
      : 0;

    if (attendRate >= 95) strengths.push('Excellent attendance record');
    if (sessions.summary.avgDuration > 0 && sessions.summary.avgDuration <= 65) strengths.push('Consistent session timing');
    if (incidents.byType.COMMENDATION > incidents.byType.COMPLAINT) strengths.push('Positive client feedback');
    if (commissions.byStatus.APPROVED > 0) strengths.push('Strong commission performance');

    return strengths.length ? strengths : ['Building experience'];
  }

  private identifyAreasForImprovement(attendance: any, sessions: any, commissions: any, incidents: any): string[] {
    const areas: string[] = [];
    const attendRate = attendance.summary.totalDays > 0
      ? (attendance.summary.present / attendance.summary.totalDays) * 100
      : 0;

    if (attendRate < 90) areas.push('Attendance could be improved');
    if (sessions.summary.overtimeHours > sessions.summary.totalHours * 0.1) areas.push('High overtime - consider scheduling adjustments');
    if (incidents.byType.COMPLAINT > 0) areas.push('Client complaints need attention');
    if (incidents.byType.MISHAP > 2) areas.push('Multiple mishaps recorded - review protocols');

    return areas.length ? areas : ['No significant concerns'];
  }

  private generateRecommendations(performance: any, incidents: any): string[] {
    const recs: string[] = [];

    if (performance.sessions.change < -10) recs.push('Session volume declining - review booking strategy');
    if (performance.revenue.change < -10) recs.push('Revenue decreasing - consider upselling or schedule optimization');
    if (incidents.byType.COMPLAINT > 0) recs.push('Schedule client feedback session');
    if (performance.commissions.change < 0) recs.push('Commission earnings dropped - review service mix');

    return recs.length ? recs : ['Maintain current performance'];
  }

  // Payslip endpoints
  @Get(':id/payslip')
  @ApiOperation({ summary: 'Get calculated payslip data for a period' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  @ApiQuery({ name: 'periodStart', required: true, description: 'Period start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'periodEnd', required: true, description: 'Period end date (YYYY-MM-DD)' })
  async getPayslip(
    @Param('id') id: string,
    @Query('periodStart') periodStart: string,
    @Query('periodEnd') periodEnd: string,
    @CurrentUser('branchId') branchId: string,
  ) {
    return this.therapistProfileService.getPayslipData(branchId, id, periodStart, periodEnd);
  }

  @Post(':id/payslip')
  @ApiOperation({ summary: 'Generate payslip with optional custom rows' })
  @ApiParam({ name: 'id', description: 'Therapist (staff) ID' })
  async generatePayslip(
    @Param('id') id: string,
    @Body() dto: GeneratePayslipDto,
    @CurrentUser('branchId') branchId: string,
  ) {
    return this.therapistProfileService.generatePayslipPdf(
      branchId,
      id,
      dto.periodStart,
      dto.periodEnd,
      dto.customRows,
    );
  }

  // Commission rate management
  @Get('commission-rates')
  @ApiOperation({ summary: 'Get all active commission rules for the branch' })
  async getCommissionRates(@CurrentUser('branchId') branchId: string) {
    return this.therapistProfileService.getCommissionRates(branchId);
  }

  @Post('commission-overrides')
  @ApiOperation({ summary: 'Set or update therapist-specific commission override' })
  async setCommissionOverride(
    @Body() dto: TherapistCommissionOverrideDto,
    @CurrentUser('branchId') branchId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const { approvalId, ...payload } = dto;
    if (!approvalId) throw new UnauthorizedException('A current Owner/Manager PIN approval is required');
    const approverId = await this.pinApproval.validateApproval(
      approvalId,
      userId,
      branchId,
      'COMMISSION_RATE_CHANGE',
      payload.staffId,
      payload,
    );
    const result = await this.therapistProfileService.setTherapistCommissionOverride(branchId, payload);
    await this.pinApproval.recordApprovedAction(
      userId,
      approverId,
      branchId,
      'COMMISSION_RATE_CHANGE',
      payload.staffId,
      { approvalId, after: result },
    );
    return result;
  }
}
