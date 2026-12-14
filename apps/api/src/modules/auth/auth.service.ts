import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenPayload } from './interfaces/token-payload.interface';

type AuthenticatedUser = NonNullable<Awaited<ReturnType<UsersService['findByEmail']>>>;
type RefreshTokenPayload = TokenPayload & { exp: number };

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async validateUser(email: string, password: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      return null;
    }
    if (user.staffProfile?.role === 'THERAPIST') {
      return null;
    }
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return null;
    }
    return user;
  }

  async login(loginDto: LoginDto, authenticatedUser?: AuthenticatedUser) {
    const user = authenticatedUser ?? await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const supportedRoles = new Set(['owner', 'manager', 'admin', 'receptionist', 'front_desk']);
    if (!user.roles.some((userRole) => supportedRoles.has(userRole.role.name.toLowerCase()))) {
      throw new UnauthorizedException('This account does not have an Owner/Manager or Receptionist login role');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    await this.usersService.updateLastLogin(user.id);
    const tokens = this.createTokenPair(user, randomUUID());
    await this.prisma.refreshSession.create({
      data: {
        sessionId: tokens.sessionId,
        tokenHash: this.hashToken(tokens.refreshToken),
        userId: user.id,
        branchId: user.branchId,
        expiresAt: tokens.expiresAt,
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        branchId: user.branchId,
        roles: user.roles.map((userRole) => userRole.role.name),
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async register(registerDto: RegisterDto) {
    const existingUser = await this.usersService.findByEmail(registerDto.email);
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        passwordHash: hashedPassword,
        fullName: registerDto.fullName,
        phone: registerDto.phone,
        branchId: registerDto.branchId,
        roles: { create: { role: { connect: { name: registerDto.role } } } },
      },
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
    });

    return this.login({ email: registerDto.email, password: registerDto.password });
  }

  async refreshToken(refreshToken: string) {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('REFRESH_TOKEN_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (payload.tokenType !== 'refresh' || !payload.sid || !payload.sub) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const now = new Date();
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, isActive: true, branchId: payload.branchId },
      include: {
        branch: true,
        staffProfile: true,
        roles: { include: { role: true } },
      },
    });
    if (!user) throw new UnauthorizedException('Invalid refresh token');

    const session = await this.prisma.refreshSession.findFirst({
      where: {
        sessionId: payload.sid,
        userId: user.id,
        branchId: user.branchId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    });
    if (!session || session.tokenHash !== this.hashToken(refreshToken)) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = this.createTokenPair(user, session.sessionId);
    const rotated = await this.prisma.refreshSession.updateMany({
      where: {
        id: session.id,
        tokenHash: this.hashToken(refreshToken),
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        tokenHash: this.hashToken(tokens.refreshToken),
        expiresAt: tokens.expiresAt,
      },
    });
    if (rotated.count !== 1) throw new UnauthorizedException('Refresh token has already been used');

    return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  }

  async logout(userId: string, sessionId: string) {
    if (!sessionId) throw new UnauthorizedException('Invalid access token');
    await this.prisma.refreshSession.updateMany({
      where: { sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      branchId: user.branchId,
      branch: user.branch,
      roles: user.roles.map((ur) => ur.role.name),
    };
  }

  private createTokenPair(user: AuthenticatedUser, sessionId: string) {
    const basePayload = {
      sub: user.id,
      email: user.email,
      branchId: user.branchId,
      roles: user.roles.map((userRole) => userRole.role.name),
      sid: sessionId,
    };
    const accessToken = this.jwtService.sign({ ...basePayload, tokenType: 'access' });
    const refreshToken = this.jwtService.sign(
      { ...basePayload, tokenType: 'refresh' },
      {
        secret: this.config.getOrThrow<string>('REFRESH_TOKEN_SECRET'),
        expiresIn: this.config.get<string>('REFRESH_TOKEN_EXPIRES_IN') || '7d',
      },
    );
    const decoded = this.jwtService.decode(refreshToken);
    if (!decoded || typeof decoded === 'string' || typeof decoded.exp !== 'number') {
      throw new Error('Refresh token expiry was not encoded');
    }
    return {
      sessionId,
      accessToken,
      refreshToken,
      expiresAt: new Date(decoded.exp * 1000),
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
