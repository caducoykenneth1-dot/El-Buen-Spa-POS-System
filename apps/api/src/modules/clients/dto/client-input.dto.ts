import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { NoteType } from '@prisma/client';
import {
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateClientDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  birthDate?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  gender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  marketingOptIn?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;
}

export class UpdateClientDto extends PartialType(CreateClientDto) {}

export class CreateClientNoteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content: string;

  @IsOptional()
  @IsEnum(NoteType)
  type?: NoteType;

  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;
}

export class UpdateClientNoteDto extends PartialType(CreateClientNoteDto) {}

export class CreateClientConsentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  type: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  version: string;
}

export class UpdateClientConsentDto extends PartialType(CreateClientConsentDto) {}
