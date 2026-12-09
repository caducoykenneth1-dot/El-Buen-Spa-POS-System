import { IsEmail, IsString, MinLength, IsOptional, IsUUID, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'admin@spa.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'password123' })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @MinLength(2)
  fullName: string;

  @ApiPropertyOptional({ example: '+639123456789' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'branch-uuid-here' })
  @IsUUID()
  branchId: string;

  @ApiProperty({ enum: ['owner', 'receptionist'] })
  @IsIn(['owner', 'receptionist'])
  role: 'owner' | 'receptionist';
}
