import { IsJWT, IsNotEmpty, IsObject, IsString, Matches, MaxLength } from 'class-validator';

export class SetAdminPinDto {
  @IsString()
  @Matches(/^\d{4,8}$/)
  pin: string;
}

export class ApprovePinDto {
  @IsString()
  @Matches(/^\d{4,8}$/)
  pin: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  action: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  entityId: string;

  @IsObject()
  payload: Record<string, unknown>;
}

export class RefreshTokenDto {
  @IsJWT()
  refreshToken: string;
}
