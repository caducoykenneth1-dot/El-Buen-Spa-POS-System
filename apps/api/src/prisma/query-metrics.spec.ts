import {
  getCurrentPrismaRequestMetrics,
  recordPrismaQuery,
  withPrismaRequestMetrics,
} from './query-metrics';

describe('Prisma request query metrics', () => {
  it('counts queries and duration in isolated asynchronous request contexts', async () => {
    const first = withPrismaRequestMetrics(async () => {
      recordPrismaQuery(3);
      await new Promise((resolve) => setTimeout(resolve, 5));
      recordPrismaQuery(4);
      return getCurrentPrismaRequestMetrics();
    });
    const second = withPrismaRequestMetrics(async () => {
      recordPrismaQuery(7);
      return getCurrentPrismaRequestMetrics();
    });

    const [firstMetrics, secondMetrics] = await Promise.all([first, second]);

    expect(firstMetrics).toEqual({ queryCount: 2, queryDurationMs: 7 });
    expect(secondMetrics).toEqual({ queryCount: 1, queryDurationMs: 7 });
    expect(getCurrentPrismaRequestMetrics()).toBeUndefined();
  });
});
