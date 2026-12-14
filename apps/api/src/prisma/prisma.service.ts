import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient, type Prisma } from '@prisma/client';
import { recordPrismaQuery } from './query-metrics';

const RETRYABLE_CONNECTION_ERROR_CODES = new Set(['P1001', 'P1002', 'P1017']);
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 30000;
type PrismaQueryClientOptions = Prisma.PrismaClientOptions & {
  log: [{ level: 'query'; emit: 'event' }] | [];
};

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('errorCode' in error)) {
    return undefined;
  }

  return typeof error.errorCode === 'string' ? error.errorCode : undefined;
}

@Injectable()
export class PrismaService extends PrismaClient<PrismaQueryClientOptions> implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    const queryMetricsEnabled = process.env.PERF_QUERY_METRICS === 'true';
    const log: PrismaQueryClientOptions['log'] = queryMetricsEnabled
      ? [{ emit: 'event', level: 'query' }]
      : [];
    super({ log });

    if (queryMetricsEnabled) {
      this.$on('query', (event) => recordPrismaQuery(event.duration));
    }
  }

  async onModuleInit(): Promise<void> {
    let retryDelayMs = INITIAL_RETRY_DELAY_MS;

    while (true) {
      try {
        await this.$connect();
        return;
      } catch (error) {
        const errorCode = getErrorCode(error);
        if (!errorCode || !RETRYABLE_CONNECTION_ERROR_CODES.has(errorCode)) {
          throw error;
        }

        this.logger.warn(
          `Database unavailable (${errorCode}); retrying in ${retryDelayMs / 1000}s`,
        );
        await new Promise<void>((resolve) => setTimeout(resolve, retryDelayMs));
        retryDelayMs = Math.min(retryDelayMs * 2, MAX_RETRY_DELAY_MS);
      }
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  async cleanDatabase() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production');
    }
    const models = Reflect.ownKeys(this).filter(
      (key) => typeof key === 'string' && !key.startsWith('_') && !key.startsWith('$'),
    );
    return Promise.all(
      models.map((model) => {
        const delegate = Reflect.get(this, model);
        const deleteMany = delegate && Reflect.get(delegate, 'deleteMany');
        if (typeof deleteMany === 'function') {
          return deleteMany.call(delegate);
        }
      }),
    );
  }
}