import { AsyncLocalStorage } from 'node:async_hooks';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { tap } from 'rxjs/operators';

export interface PrismaRequestMetrics {
  queryCount: number;
  queryDurationMs: number;
}

const requestMetrics = new AsyncLocalStorage<PrismaRequestMetrics>();

export function withPrismaRequestMetrics<T>(callback: () => T): T {
  return requestMetrics.run({ queryCount: 0, queryDurationMs: 0 }, callback);
}

export function recordPrismaQuery(durationMs: number): void {
  const metrics = requestMetrics.getStore();
  if (!metrics) return;

  metrics.queryCount += 1;
  metrics.queryDurationMs += durationMs;
}

export function getCurrentPrismaRequestMetrics(): PrismaRequestMetrics | undefined {
  return requestMetrics.getStore();
}

export function prismaQueryMetricsMiddleware(
  request: Request,
  _response: Response,
  next: NextFunction,
): void {
  if (request.header('x-perf-query-metrics') === '1') {
    withPrismaRequestMetrics(next);
    return;
  }

  next();
}

export class PrismaQueryMetricsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const metrics = getCurrentPrismaRequestMetrics();
    if (!metrics || context.getType() !== 'http') return next.handle();

    const response = context.switchToHttp().getResponse<Response>();
    const writeMetricsHeaders = () => {
      response.setHeader('X-Prisma-Query-Count', String(metrics.queryCount));
      response.setHeader('X-Prisma-Query-Duration-Ms', metrics.queryDurationMs.toFixed(2));
    };

    return next.handle().pipe(tap({ next: writeMetricsHeaders, error: writeMetricsHeaders }));
  }
}
