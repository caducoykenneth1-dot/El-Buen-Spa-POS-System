import { createHash } from 'crypto';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService refresh sessions', () => {
  const prisma = {
    user: { findFirst: jest.fn() },
    refreshSession: { findFirst: jest.fn(), updateMany: jest.fn() },
  };
  const jwtService = {
    verifyAsync: jest.fn(),
    sign: jest.fn(),
    decode: jest.fn(),
  };
  const config = {
    getOrThrow: jest.fn(() => 'refresh-secret'),
    get: jest.fn(() => '7d'),
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as UsersService,
    jwtService as unknown as JwtService,
    config as unknown as ConfigService,
  );
  const refreshToken = 'old-refresh-token';
  const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
  const user = {
    id: 'user-1',
    email: 'user@example.test',
    branchId: 'branch-1',
    roles: [{ role: { name: 'manager' } }],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jwtService.verifyAsync.mockResolvedValue({
      tokenType: 'refresh',
      sid: 'session-1',
      sub: 'user-1',
      branchId: 'branch-1',
    });
    prisma.user.findFirst.mockResolvedValue(user);
    prisma.refreshSession.findFirst.mockResolvedValue({
      id: 'session-row-1',
      sessionId: 'session-1',
      tokenHash,
    });
    jwtService.sign
      .mockReturnValueOnce('new-access-token')
      .mockReturnValueOnce('new-refresh-token');
    jwtService.decode.mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 3600 });
  });

  it('rotates a refresh token with a compare-and-swap update', async () => {
    prisma.refreshSession.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.refreshToken(refreshToken);

    expect(result).toEqual({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
    });
    expect(prisma.refreshSession.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tokenHash }),
      data: expect.objectContaining({
        tokenHash: createHash('sha256').update('new-refresh-token').digest('hex'),
      }),
    }));
  });

  it('rejects a replayed refresh token when its rotation loses the compare-and-swap', async () => {
    prisma.refreshSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.refreshToken(refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('revokes the current session on logout', async () => {
    prisma.refreshSession.updateMany.mockResolvedValue({ count: 1 });

    await service.logout('user-1', 'session-1');

    expect(prisma.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { sessionId: 'session-1', userId: 'user-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
