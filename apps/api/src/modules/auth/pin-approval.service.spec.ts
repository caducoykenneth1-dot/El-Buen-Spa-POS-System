import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { PinApprovalService } from './pin-approval.service';

describe('PinApprovalService rate limiting', () => {
  it('clears user and IP failure counters after a valid PIN', async () => {
    const hashedPin = await bcrypt.hash('1234', 4);
    const prisma = {
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'manager-1' }]) },
      setting: {
        findMany: jest.fn().mockResolvedValue([{
          key: 'admin_pin_hash_manager-1',
          value: hashedPin,
        }]),
      },
    };
    const rateLimit = {
      consume: jest.fn(),
      clear: jest.fn(),
    };
    const audit = { log: jest.fn() };
    const service = new PinApprovalService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      rateLimit as unknown as AuthRateLimitService,
    );

    await service.approve('receptionist-1', 'branch-1', '1234', 'PRICE_OVERRIDE', 'order-1', {}, '127.0.0.1');

    expect(rateLimit.clear).toHaveBeenCalledWith([
      { scope: 'pin-approval-user', value: 'receptionist-1' },
      { scope: 'pin-approval-ip', value: '127.0.0.1' },
    ]);
  });
});
