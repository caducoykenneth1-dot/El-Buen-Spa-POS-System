import { IsString, IsOptional, IsDateString, IsEnum, IsNumber, IsInt, Min, Max, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IncidentType } from '@prisma/client';

export class DateRangeDto {
  @ApiProperty({ description: 'Start date (ISO string)', example: '2024-01-01' })
  @IsDateString()
  from: string;

  @ApiProperty({ description: 'End date (ISO string)', example: '2024-01-31' })
  @IsDateString()
  to: string;
}

export class PeriodPresetDto {
  @ApiPropertyOptional({ description: 'Preset period', enum: ['today', 'week', 'month', 'quarter', 'year', 'custom'] })
  @IsOptional()
  @IsEnum(['today', 'week', 'month', 'quarter', 'year', 'custom'])
  preset?: 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

  @ApiPropertyOptional({ description: 'Custom start date (required if preset=custom)' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'Custom end date (required if preset=custom)' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class CreateIncidentDto {
  @ApiProperty({ description: 'Incident type', enum: IncidentType })
  @IsEnum(IncidentType)
  type: IncidentType;

  @ApiProperty({ description: 'Description of the incident' })
  @IsString()
  description: string;

  @ApiProperty({ description: 'Date of incident (YYYY-MM-DD)' })
  @IsDateString()
  date: string;
}

export class PayslipRowDto {
  @ApiProperty({ description: 'Row label', example: 'Basic Salary' })
  @IsString()
  label: string;

  @ApiProperty({ description: 'Amount in centavos', example: 1500000 })
  @IsInt()
  @Min(0)
  amount: number;

  @ApiPropertyOptional({ description: 'Row type for grouping', example: 'earning' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'Display order', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;

  @ApiPropertyOptional({ description: 'Whether row is editable', example: true })
  @IsOptional()
  editable?: boolean;
}

export class GeneratePayslipDto {
  @ApiProperty({ description: 'Pay period start date (YYYY-MM-DD)' })
  @IsDateString()
  periodStart: string;

  @ApiProperty({ description: 'Pay period end date (YYYY-MM-DD)' })
  @IsDateString()
  periodEnd: string;

  @ApiPropertyOptional({ description: 'Custom payslip rows (overrides calculated)', type: [PayslipRowDto] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => PayslipRowDto)
  customRows?: PayslipRowDto[];
}

export class CommissionRateDto {
  @ApiProperty({ description: 'Service ID (optional - global if not provided)' })
  @IsOptional()
  @IsString()
  serviceId?: string;

  @ApiProperty({ description: 'Commission rate percentage', example: 30 })
  @IsNumber()
  @Min(0)
  @Max(100)
  rate: number;

  @ApiPropertyOptional({ description: 'Minimum revenue threshold', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minRevenue?: number;

  @ApiPropertyOptional({ description: 'Maximum revenue threshold', example: 10000000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxRevenue?: number;
}

export class TherapistCommissionOverrideDto {
  @ApiProperty({ description: 'Therapist (staff) ID' })
  @IsString()
  staffId: string;

  @ApiProperty({ description: 'Commission rate percentage', example: 35 })
  @IsNumber()
  @Min(0)
  @Max(100)
  rate: number;

  @ApiPropertyOptional({ description: 'Effective from date', example: '2024-01-01' })
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @ApiPropertyOptional({ description: 'Effective to date', example: '2024-12-31' })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @ApiPropertyOptional({ description: 'Single-use Owner/Manager PIN approval ID' })
  @IsOptional()
  @IsString()
  approvalId?: string;
}