import { Module } from '@nestjs/common';
import { TherapistProfileService } from './therapist-profile.service';
import { TherapistProfileController } from './therapist-profile.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [PrismaModule, WebsocketModule],
  controllers: [TherapistProfileController],
  providers: [TherapistProfileService],
  exports: [TherapistProfileService],
})
export class TherapistProfileModule {}