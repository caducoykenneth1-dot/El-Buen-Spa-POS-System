import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { TokenPayload } from '../interfaces/token-payload.interface';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService, private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: TokenPayload) {
    if (payload.tokenType !== 'access' || !payload.sid) {
      throw new UnauthorizedException('Invalid access token');
    }
    const session = await this.prisma.refreshSession.findFirst({
      where: {
        sessionId: payload.sid,
        userId: payload.sub,
        branchId: payload.branchId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!session) throw new UnauthorizedException('Session has expired or been revoked');

    return {
      sub: payload.sub,
      email: payload.email,
      branchId: payload.branchId,
      roles: payload.roles,
      sid: payload.sid,
    };
  }
}