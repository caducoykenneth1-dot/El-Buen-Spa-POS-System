import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { BranchesModule } from './modules/branches/branches.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ServicesModule } from './modules/services/services.module';
import { RoomsModule } from './modules/rooms/rooms.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { PosModule } from './modules/pos/pos.module';
import { PackagesModule } from './modules/packages/packages.module';
import { StaffModule } from './modules/staff/staff.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AuditModule } from './modules/audit/audit.module';
import { WebsocketModule } from './modules/websocket/websocket.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { TherapistProfileModule } from './modules/therapist-profile/therapist-profile.module';
import { AccessControlModule } from './common/access-control.module';

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AccessControlModule,
    AuthModule,
    BranchesModule,
    UsersModule,
    RolesModule,
    ClientsModule,
    ServicesModule,
    RoomsModule,
    AppointmentsModule,
    PosModule,
    PackagesModule,
    StaffModule,
    InventoryModule,
    ReportsModule,
    AuditModule,
    WebsocketModule,
    SessionsModule,
    TherapistProfileModule,
  ],
})
export class AppModule {}
