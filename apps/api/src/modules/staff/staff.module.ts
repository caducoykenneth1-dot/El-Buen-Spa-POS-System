import { Module } from '@nestjs/common';
import { StaffService } from './staff.service';
import { StaffController } from './staff.controller';
import { AttendanceService } from './attendance/attendance.service';
import { AttendanceController } from './attendance/attendance.controller';
import { CommissionsService } from './commissions/commissions.service';
import { CommissionsController } from './commissions/commissions.controller';
import { WebsocketModule } from '../websocket/websocket.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [WebsocketModule, AuditModule],
  controllers: [StaffController, AttendanceController, CommissionsController],
  providers: [StaffService, AttendanceService, CommissionsService],
  exports: [StaffService, AttendanceService, CommissionsService],
})
export class StaffModule {}