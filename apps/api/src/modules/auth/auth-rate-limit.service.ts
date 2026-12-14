import { createHmac } from 'crypto';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface RateLimitSubject {
  scope: string;
  value: string;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

@Injectable()
export class AuthRateLimitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async consume(subjects: RateLimitSubject[]): Promise<void> {
    const keys = this.uniqueKeys(subjects);
    if (keys.length === 0) return;

    for (let retry = 0; retry < 3; retry += 1) {
      try {
        const locked = await this.prisma.$transaction(async (transaction) => {
          const now = new Date();
          const buckets = await Promise.all(keys.map(({ scope, subjectHash }) =>
            transaction.authRateLimitBucket.findUnique({
              where: { scope_subjectHash: { scope, subjectHash } },
            }),
          ));

          if (buckets.some((bucket) => bucket?.lockedUntil && bucket.lockedUntil > now)) {
            return true;
          }

          for (let index = 0; index < keys.length; index += 1) {
            const { scope, subjectHash } = keys[index];
            const current = buckets[index];
            const activeWindow = current && current.windowExpiresAt > now;
            const attempts = activeWindow ? current.attempts + 1 : 1;
            const windowStartedAt = activeWindow ? current.windowStartedAt : now;
            const windowExpiresAt = activeWindow
              ? current.windowExpiresAt
              : new Date(now.getTime() + WINDOW_MS);
            const lockedUntil = attempts >= MAX_ATTEMPTS
              ? new Date(now.getTime() + LOCKOUT_MS)
              : null;
            const expiresAt = lockedUntil && lockedUntil > windowExpiresAt
              ? lockedUntil
              : windowExpiresAt;
            const data = {
              attempts,
              windowStartedAt,
              windowExpiresAt,
              lockedUntil,
              expiresAt,
            };

            if (current) {
              await transaction.authRateLimitBucket.update({
                where: { id: current.id },
                data,
              });
            } else {
              await transaction.authRateLimitBucket.create({
                data: { scope, subjectHash, ...data },
              });
            }
          }

          return false;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

        if (locked) {
          throw new HttpException(
            'Too many requests. Try again after the lockout period.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        return;
      } catch (error) {
        if (error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS) throw error;
        if (this.isRetryableConflict(error) && retry < 2) continue;
        throw error;
      }
    }
  }

  async clear(subjects: RateLimitSubject[]): Promise<void> {
    const keys = this.uniqueKeys(subjects);
    if (keys.length === 0) return;
    await this.prisma.authRateLimitBucket.deleteMany({
      where: { OR: keys.map(({ scope, subjectHash }) => ({ scope, subjectHash })) },
    });
  }

  @Cron(CronExpression.EVERY_HOUR)
  async removeExpiredBuckets(): Promise<void> {
    await this.prisma.authRateLimitBucket.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }

  private uniqueKeys(subjects: RateLimitSubject[]): Array<{ scope: string; subjectHash: string }> {
    const secret = this.config.getOrThrow<string>('JWT_SECRET');
    const keys = new Map<string, { scope: string; subjectHash: string }>();
    for (const { scope, value } of subjects) {
      if (!value) continue;
      const subjectHash = createHmac('sha256', secret).update(`${scope}:${value}`).digest('hex');
      keys.set(`${scope}:${subjectHash}`, { scope, subjectHash });
    }
    return [...keys.values()];
  }

  private isRetryableConflict(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError
      && (error.code === 'P2002' || error.code === 'P2034');
  }
}
