import { IsString, IsOptional, IsNumber, IsInt, Min, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StartSessionDto {
  @ApiProperty({ description: 'Appointment ID to link session' })
  @IsUUID()
  appointmentId: string;

  @ApiProperty({ description: 'Staff (therapist) ID' })
  @IsUUID()
  staffId: string;

  @ApiProperty({ description: 'Planned duration in minutes', example: 60 })
  @IsInt()
  @Min(1)
  durationMin: number;
}

export class TickSessionDto {
  @ApiProperty({ description: 'Elapsed seconds since session start', example: 1800 })
  @IsInt()
  @Min(0)
  elapsedSeconds: number;

  @ApiPropertyOptional({ description: 'Overtime seconds', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  overtimeSeconds?: number;
}

export class CompleteSessionDto {
  @ApiPropertyOptional({ description: 'Final elapsed seconds', example: 3600 })
  @IsOptional()
  @IsInt()
  @Min(0)
  elapsedSeconds?: number;

  @ApiPropertyOptional({ description: 'Final overtime seconds', example: 300 })
  @IsOptional()
  @IsInt()
  @Min(0)
  overtimeSeconds?: number;
}

export class WalkInDto {
  @ApiProperty({ description: 'Client ID' })
  @IsUUID()
  clientId: string;

  @ApiProperty({ description: 'Service ID' })
  @IsUUID()
  serviceId: string;

  @ApiPropertyOptional({ description: 'Room ID (optional)' })
  @IsOptional()
  @IsUUID()
  roomId?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CheckInAppointmentDto {
  @ApiPropertyOptional({ description: 'Staff ID to assign (optional, uses rotation if not provided)' })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiPropertyOptional({ description: 'Room ID (optional)' })
  @IsOptional()
  @IsUUID()
  roomId?: string;
}