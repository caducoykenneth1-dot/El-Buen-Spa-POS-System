import { CashMovementType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class OpenCashSessionDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  openingFloat: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CloseCashSessionDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  actualCash: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class AddCashMovementDto {
  @IsEnum(CashMovementType)
  type: CashMovementType;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  staffId?: string;
}
