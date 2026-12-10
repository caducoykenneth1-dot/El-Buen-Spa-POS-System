import { PaymentsService } from './payments.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';

describe('PaymentsService.findAll', () => {
  it('limits payment results to the current branch', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      payment: { findMany },
    } as unknown as PrismaService;
    const service = new PaymentsService(prisma, {} as WebsocketGateway);

    await service.findAll('branch-1', { orderId: 'order-1' });

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { order: { branchId: 'branch-1' }, orderId: 'order-1' },
    }));
  });
});
