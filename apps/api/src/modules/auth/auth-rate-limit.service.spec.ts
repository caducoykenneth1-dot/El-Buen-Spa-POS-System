import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthRateLimitService } from './auth-rate-limit.service';

describe('AuthRateLimitService', () => {
  it('locks a subject after five requests in the active window', async () => {
    const buckets = new Map<string, any>();
    let nextId = 1;
    const authRateLimitBucket = {
      findUnique: jest.fn(({ where }) => Promise.resolve(
        buckets.get(`${where.scope_subjectHash.scope}:${where.scope_subjectHash.subjectHash}`) ?? null,
      )),
      create: jest.fn(({ data }) => {
        const bucket = { id: `bucket-${nextId++}`, ...data };
        buckets.set(`${data.scope}:${data.subjectHash}`, bucket);
        return Promise.resolve(bucket);
      }),
      update: jest.fn(({ where, data }) => {
        const entry = [...buckets.entries()].find(([, bucket]) => bucket.id === where.id);
        if (!entry) throw new Error('Rate-limit bucket not found');
        const updated = { ...entry[1], ...data };
        buckets.set(entry[0], updated);
        return Promise.resolve(updated);
      }),
    };
    const prisma = {
      $transaction: jest.fn((callback) => callback({ authRateLimitBucket })),
    };
    const config = { getOrThrow: jest.fn(() => 'test-hmac-key') };
    const service = new AuthRateLimitService(
      prisma as unknown as PrismaService,
      config as unknown as ConfigService,
    );
    const subject = [{ scope: 'pin-user', value: 'user-1' }];

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await service.consume(subject);
    }

    await expect(service.consume(subject)).rejects.toThrow('Too many requests');
  });
});
