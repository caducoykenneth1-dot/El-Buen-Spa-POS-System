import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  let service: PrismaService;

  beforeEach(() => {
    service = new PrismaService();
    jest.useFakeTimers();
  });

  afterEach(async () => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    await service.$disconnect();
  });

  it('retries transient database connection errors until connected', async () => {
    const connect = jest
      .spyOn(service, '$connect')
      .mockRejectedValueOnce({ errorCode: 'P1001' })
      .mockResolvedValueOnce(undefined);

    const initialization = service.onModuleInit();
    await jest.advanceTimersByTimeAsync(1000);

    await expect(initialization).resolves.toBeUndefined();
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it('throws non-transient database errors without retrying', async () => {
    const error = Object.assign(new Error('Invalid database credentials'), {
      errorCode: 'P1000',
    });
    const connect = jest.spyOn(service, '$connect').mockRejectedValue(error);

    await expect(service.onModuleInit()).rejects.toBe(error);
    expect(connect).toHaveBeenCalledTimes(1);
  });
});
