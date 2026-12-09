import { ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService role assignments', () => {
  const prisma = {
    user: {
      findFirst: jest.fn(),
    },
    role: {
      findUnique: jest.fn(),
    },
    userRole: {
      create: jest.fn(),
      delete: jest.fn(),
    },
  } as unknown as PrismaService;
  const service = new UsersService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findFirst = jest.fn().mockResolvedValue({ id: 'target-user' });
    prisma.role.findUnique = jest.fn().mockResolvedValue({ id: 'owner-role', name: 'owner' });
    prisma.userRole.create = jest.fn().mockResolvedValue({ id: 'assignment' });
    prisma.userRole.delete = jest.fn().mockResolvedValue({ id: 'assignment' });
  });

  it('prevents a manager from granting an Owner role', async () => {
    await expect(
      service.assignRole('target-user', 'owner-role', 'branch', 'manager-user', ['manager']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.userRole.create).not.toHaveBeenCalled();
  });

  it('allows a manager to grant a Receptionist role', async () => {
    prisma.role.findUnique = jest.fn().mockResolvedValue({ id: 'receptionist-role', name: 'receptionist' });

    await service.assignRole('target-user', 'receptionist-role', 'branch', 'manager-user', ['manager']);

    expect(prisma.userRole.create).toHaveBeenCalledWith({
      data: { userId: 'target-user', roleId: 'receptionist-role' },
      include: { role: true },
    });
  });

  it('prevents managers from removing Owner roles', async () => {
    await expect(
      service.removeRole('target-user', 'owner-role', 'branch', 'manager-user', ['manager']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.userRole.delete).not.toHaveBeenCalled();
  });

  it('prevents users from changing their own login role', async () => {
    await expect(
      service.assignRole('manager-user', 'owner-role', 'branch', 'manager-user', ['manager']),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });
});
