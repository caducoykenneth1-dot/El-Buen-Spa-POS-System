import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';

export interface AuthenticatedSocket extends Socket {
  user?: {
    sub: string;
    email: string;
    branchId: string;
    roles: string[];
  };
}

export interface WSEvents {
  // Therapist events
  'therapist:status': { staffId: string; status: string; timeIn?: string; timeOut?: string };
  'therapist:checked-in': { staffId: string; employeeCode: string; fullName: string };
  'therapist:checked-out': { staffId: string };

  // Rotation queue events
  'rotation:updated': { therapists: Array<{ id: string; rotationPosition: number; fullName: string }> };
  'rotation:next-changed': { nextTherapistId: string; nextTherapistName: string };

  // Appointment events
  'appointment:status': { appointmentId: string; status: string; therapistId?: string; roomId?: string };
  'appointment:created': { appointment: any };
  'appointment:updated': { appointment: any };
  'appointment:deleted': { appointmentId: string };

  // Cash session events
  'cashSession:opened': { session: any };
  'cashSession:closed': { session: any };
  'cashSession:movement': { movement: any };

  // Order/POS events
  'order:created': { order: any };
  'order:paid': { orderId: string; amount: number; method: string };

  // Expense events
  'expense:created': { expense: any };
  'expense:updated': { expense: any };
  'expense:deleted': { expenseId: string };

  // Inventory events
  'stock:updated': { productId: string; quantity: number; movementType: string };
  'stock:low': { productId: string; productName: string; currentStock: number; minLevel: number };

  // System events
  'system:notification': { type: 'info' | 'warning' | 'error' | 'success'; message: string };
}

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
  namespace: '/ws',
})
export class WebsocketGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger(WebsocketGateway.name);
  private connectedClients = new Map<string, AuthenticatedSocket>();

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  afterInit(server: Server) {
    this.logger.log('WebSocket gateway initialized');
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Extract token from handshake auth or query
      const token = client.handshake.auth?.token || client.handshake.query?.token;

      if (!token) {
        this.logger.warn(`Client ${client.id} connected without token, disconnecting`);
        client.disconnect();
        return;
      }

      // Verify JWT token
      const payload = this.jwtService.verify(token, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      });

      // Attach user to socket
      client.user = {
        sub: payload.sub,
        email: payload.email,
        branchId: payload.branchId,
        roles: payload.roles,
      };

      // Join branch room for scoped events
      client.join(`branch:${client.user.branchId}`);

      // Join role-specific rooms
      const roles = client.user.roles.map((role) => role.toLowerCase());
      if (roles.some((role) => ['owner', 'admin', 'manager'].includes(role))) {
        client.join(this.roleRoom(client.user.branchId, 'management'));
      }
      if (roles.some((role) => ['receptionist', 'front_desk'].includes(role))) {
        client.join(this.roleRoom(client.user.branchId, 'reception'));
      }
      if (roles.includes('therapist')) {
        client.join(this.roleRoom(client.user.branchId, 'therapist'));
      }

      // Track connected client
      this.connectedClients.set(client.id, client);

      this.logger.log(
        `Client connected: ${client.id} (user: ${client.user.email}, branch: ${client.user.branchId}, roles: ${client.user.roles.join(', ')})`,
      );

      // Send connection confirmation
      client.emit('connected', {
        socketId: client.id,
        branchId: client.user.branchId,
        roles: client.user.roles,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error(`Authentication failed for client ${client.id}: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.connectedClients.delete(client.id);
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('subscribe:therapists')
  handleSubscribeTherapists(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.subscribeToChannel(client, 'therapists', ['receptionist', 'manager', 'therapist'], 'Subscribed to therapist updates');
  }

  @SubscribeMessage('subscribe:appointments')
  handleSubscribeAppointments(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.subscribeToChannel(client, 'appointments', ['receptionist', 'manager', 'therapist'], 'Subscribed to appointment updates');
  }

  @SubscribeMessage('subscribe:rotation')
  handleSubscribeRotation(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.subscribeToChannel(client, 'rotation', ['receptionist', 'manager', 'therapist'], 'Subscribed to rotation queue updates');
  }

  @SubscribeMessage('subscribe:cash-session')
  handleSubscribeCashSession(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.subscribeToChannel(client, 'cash-session', ['receptionist', 'manager'], 'Subscribed to cash session updates');
  }

  @SubscribeMessage('subscribe:pos')
  handleSubscribePOS(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.subscribeToChannel(client, 'pos', ['receptionist', 'manager'], 'Subscribed to POS updates');
  }

  @SubscribeMessage('subscribe:inventory')
  handleSubscribeInventory(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.subscribeToChannel(client, 'inventory', ['receptionist', 'manager'], 'Subscribed to inventory updates');
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: AuthenticatedSocket) {
    return { pong: true, timestamp: new Date().toISOString() };
  }

  // Helper methods to emit events to specific rooms
  emitToBranch(branchId: string, event: string, data: any) {
    this.server.to(`branch:${branchId}`).emit(event, data);
  }

  emitToRole(branchId: string, role: string, event: string, data: any) {
    this.server.to(this.roleRoom(branchId, role)).emit(event, data);
  }

  emitToRoom(branchId: string, room: string, event: string, data: any) {
    this.server.to(this.channelRoom(branchId, room)).emit(event, data);
  }

  private roleRoom(branchId: string, role: string) {
    return `branch:${branchId}:role:${role}`;
  }

  private channelRoom(branchId: string, channel: string) {
    return `branch:${branchId}:channel:${channel}`;
  }

  private subscribeToChannel(
    client: AuthenticatedSocket,
    channel: string,
    allowedRoles: string[],
    message: string,
  ) {
    if (!client.user) return { error: 'Not authenticated' };
    if (!this.hasAnyRole(client, allowedRoles)) return { error: 'Forbidden' };
    client.join(this.channelRoom(client.user.branchId, channel));
    return { success: true, message };
  }

  private hasAnyRole(client: AuthenticatedSocket, allowedRoles: string[]) {
    const roles = new Set((client.user?.roles ?? []).map((role) => role.toLowerCase()));
    return allowedRoles.some((role) => {
      if (role === 'manager') return ['manager', 'owner', 'admin'].some((candidate) => roles.has(candidate));
      if (role === 'receptionist') return ['receptionist', 'front_desk'].some((candidate) => roles.has(candidate));
      return roles.has(role);
    });
  }

  // Therapist events
  emitTherapistStatus(branchId: string, data: {
    staffId: string;
    status: string;
    timeIn?: string | null;
    timeOut?: string | null;
  }) {
    this.emitToBranch(branchId, 'therapist:status', data);
    this.emitToRoom(branchId, 'therapists', 'therapist:status', data);
    this.emitToRole(branchId, 'reception', 'therapist:status', data);
    this.emitToRole(branchId, 'management', 'therapist:status', data);
  }

  emitTherapistCheckedIn(branchId: string, data: { staffId: string; employeeCode: string; fullName: string }) {
    this.emitToBranch(branchId, 'therapist:checked-in', data);
    this.emitToRoom(branchId, 'therapists', 'therapist:checked-in', data);
    this.emitToRole(branchId, 'reception', 'therapist:checked-in', data);
  }

  emitTherapistCheckedOut(branchId: string, data: { staffId: string }) {
    this.emitToBranch(branchId, 'therapist:checked-out', data);
    this.emitToRoom(branchId, 'therapists', 'therapist:checked-out', data);
    this.emitToRole(branchId, 'reception', 'therapist:checked-out', data);
  }

  // Rotation queue events
  emitRotationUpdated(branchId: string, therapists: Array<{ id: string; rotationPosition: number; fullName: string }>) {
    this.emitToBranch(branchId, 'rotation:updated', { therapists });
    this.emitToRoom(branchId, 'rotation', 'rotation:updated', { therapists });
    this.emitToRole(branchId, 'reception', 'rotation:updated', { therapists });
  }

  emitRotationNextChanged(branchId: string, nextTherapistId: string, nextTherapistName: string) {
    this.emitToBranch(branchId, 'rotation:next-changed', { nextTherapistId, nextTherapistName });
    this.emitToRoom(branchId, 'rotation', 'rotation:next-changed', { nextTherapistId, nextTherapistName });
    this.emitToRole(branchId, 'reception', 'rotation:next-changed', { nextTherapistId, nextTherapistName });
  }

  // Appointment events
  emitAppointmentStatus(branchId: string, data: { appointmentId: string; status: string; therapistId?: string; roomId?: string | null }) {
    this.emitToRoom(branchId, 'appointments', 'appointment:status', data);
    this.emitToRole(branchId, 'reception', 'appointment:status', data);
    this.emitToRole(branchId, 'therapist', 'appointment:status', data);
  }

  emitAppointmentCreated(branchId: string, appointment: any) {
    this.emitToRoom(branchId, 'appointments', 'appointment:created', { appointment });
    this.emitToRole(branchId, 'reception', 'appointment:created', { appointment });
    this.emitToRole(branchId, 'therapist', 'appointment:created', { appointment });
  }

  emitAppointmentUpdated(branchId: string, appointment: any) {
    this.emitToRoom(branchId, 'appointments', 'appointment:updated', { appointment });
    this.emitToRole(branchId, 'reception', 'appointment:updated', { appointment });
    this.emitToRole(branchId, 'therapist', 'appointment:updated', { appointment });
  }

  emitAppointmentDeleted(branchId: string, appointmentId: string) {
    this.emitToRoom(branchId, 'appointments', 'appointment:deleted', { appointmentId });
    this.emitToRole(branchId, 'reception', 'appointment:deleted', { appointmentId });
  }

  // Cash session events
  emitCashSessionOpened(branchId: string, session: any) {
    this.emitToRoom(branchId, 'cash-session', 'cashSession:opened', { session });
    this.emitToRole(branchId, 'management', 'cashSession:opened', { session });
  }

  emitCashSessionClosed(branchId: string, session: any) {
    this.emitToRoom(branchId, 'cash-session', 'cashSession:closed', { session });
    this.emitToRole(branchId, 'management', 'cashSession:closed', { session });
  }

  emitCashSessionMovement(branchId: string, movement: any) {
    this.emitToRoom(branchId, 'cash-session', 'cashSession:movement', { movement });
    this.emitToRole(branchId, 'management', 'cashSession:movement', { movement });
  }

  // POS/Order events
  emitOrderCreated(branchId: string, order: any) {
    this.emitToRoom(branchId, 'pos', 'order:created', { order });
    this.emitToRole(branchId, 'reception', 'order:created', { order });
    this.emitToRole(branchId, 'management', 'order:created', { order });
  }

  emitOrderPaid(branchId: string, orderId: string, amount: number, method: string) {
    this.emitToRoom(branchId, 'pos', 'order:paid', { orderId, amount, method });
    this.emitToRole(branchId, 'management', 'order:paid', { orderId, amount, method });
  }

  // Expense events
  emitExpenseCreated(branchId: string, expense: any) {
    this.emitToRole(branchId, 'management', 'expense:created', { expense });
  }

  emitExpenseUpdated(branchId: string, expense: any) {
    this.emitToRole(branchId, 'management', 'expense:updated', { expense });
  }

  emitExpenseDeleted(branchId: string, expenseId: string) {
    this.emitToRole(branchId, 'management', 'expense:deleted', { expenseId });
  }

  // Inventory events
  emitStockUpdated(branchId: string, data: { productId: string; quantity: number; movementType: string }) {
    this.emitToRoom(branchId, 'inventory', 'stock:updated', data);
    this.emitToRole(branchId, 'management', 'stock:updated', data);
  }

  emitStockLow(branchId: string, data: { productId: string; productName: string; currentStock: number; minLevel: number }) {
    this.emitToRoom(branchId, 'inventory', 'stock:low', data);
    this.emitToRole(branchId, 'management', 'stock:low', data);
  }

  // System notifications
  emitNotification(branchId: string, type: 'info' | 'warning' | 'error' | 'success', message: string) {
    this.emitToBranch(branchId, 'system:notification', { type, message });
  }

  // Get connected clients count for a branch
  getConnectedClientsCount(branchId: string): number {
    let count = 0;
    for (const client of this.connectedClients.values()) {
      if (client.user?.branchId === branchId) count++;
    }
    return count;
  }
}