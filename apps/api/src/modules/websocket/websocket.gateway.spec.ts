import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Server } from 'socket.io';
import { WebsocketGateway } from './websocket.gateway';

describe('WebsocketGateway branch isolation', () => {
  it('sends appointment events only to branch-scoped rooms', () => {
    const server = {
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    } as unknown as Server;
    const gateway = new WebsocketGateway(
      {} as JwtService,
      {} as ConfigService,
    );
    gateway.server = server;

    gateway.emitAppointmentCreated('branch-1', { id: 'appointment-1' });

    const rooms = (server.to as jest.Mock).mock.calls.map(([room]) => room as string);
    expect(rooms.length).toBeGreaterThan(0);
    expect(rooms.every((room) => room.startsWith('branch:branch-1'))).toBe(true);
    expect(rooms).not.toContain('appointments');
    expect(rooms).not.toContain('role:reception');
  });

  it('joins a branch-specific room for POS subscriptions', () => {
    const gateway = new WebsocketGateway(
      {} as JwtService,
      {} as ConfigService,
    );
    const client = {
      user: {
        sub: 'user-1',
        email: 'user@example.test',
        branchId: 'branch-1',
        roles: ['receptionist'],
      },
      join: jest.fn(),
    };

    gateway.handleSubscribePOS(client as never);

    expect(client.join).toHaveBeenCalledWith('branch:branch-1:channel:pos');
  });

  it('rejects subscriptions outside the authenticated role policy', () => {
    const gateway = new WebsocketGateway(
      {} as JwtService,
      {} as ConfigService,
    );
    const client = {
      user: {
        sub: 'therapist-1',
        email: 'therapist@example.test',
        branchId: 'branch-1',
        roles: ['therapist'],
      },
      join: jest.fn(),
    };

    expect(gateway.handleSubscribeCashSession(client as never)).toEqual({ error: 'Forbidden' });
    expect(client.join).not.toHaveBeenCalled();
  });
});
