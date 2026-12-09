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
        secret: this.configService.get<string>('JWT_SECRET') || 'default_secret',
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
      if (client.user.roles.includes('OWNER') || client.user.roles.includes('MANAGER')) {
        client.join('role:management');
      }
      if (client.user.roles.includes('RECEPTIONIST') || client.user.roles.includes('FRONT_DESK')) {
        client.join('role:reception');
      }
      if (client.user.roles.includes('THERAPIST')) {
        client.join('role:therapist');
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
    if (!client.user) return { error: 'Not authenticated' };
    client.join('therapists');
    return { success: true, message: 'Subscribed to therapist updates' };
  }

  @SubscribeMessage('subscribe:appointments')
  handleSubscribeAppointments(@ConnectedSocket() client: AuthenticatedSocket) {
    if (!client.user) return { error: 'Not authenticated' };
    client.join('appointments');
    return { success: true, message: 'Subscribed to appointment updates' };
  }

  @SubscribeMessage('subscribe:rotation')
  handleSubscribeRotation(@ConnectedSocket() client: AuthenticatedSocket) {
    if (!client.user) return { error: 'Not authenticated' };
    client.join('rotation');
    return { success: true, message: 'Subscribed to rotation queue updates' };
  }

  @SubscribeMessage('subscribe:cash-session')
  handleSubscribeCashSession(@ConnectedSocket() client: AuthenticatedSocket) {
    if (!client.user) return { error: 'Not authenticated' };
    client.join('cash-session');
    return { success: true, message: 'Subscribed to cash session updates' };
  }

  @SubscribeMessage('subscribe:pos')
  handleSubscribePOS(@ConnectedSocket() client: AuthenticatedSocket) {
    if (!client.user) return { error: 'Not authenticated' };
    client.join('pos');
    return { success: true, message: 'Subscribed to POS updates' };
  }

  @SubscribeMessage('subscribe:inventory')
  handleSubscribeInventory(@ConnectedSocket() client: AuthenticatedSocket) {
    if (!client.user) return { error: 'Not authenticated' };
    client.join('inventory');
    return { success: true, message: 'Subscribed to inventory updates' };
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: AuthenticatedSocket) {
    return { pong: true, timestamp: new Date().toISOString() };
  }

  // Helper methods to emit events to specific rooms
  emitToBranch(branchId: string, event: string, data: any) {
    this.server.to(`branch:${branchId}`).emit(event, data);
  }

  emitToRole(role: string, event: string, data: any) {
    this.server.to(`role:${role}`).emit(event, data);
  }

  emitToRoom(room: string, event: string, data: any) {
    this.server.to(room).emit(event, data);
  }

  // Therapist events
  emitTherapistStatus(branchId: string, data: {
    staffId: string;
    status: string;
    timeIn?: string | null;
    timeOut?: string | null;
  }) {
    this.emitToBranch(branchId, 'therapist:status', data);
    this.emitToRoom('therapists', 'therapist:status', data);
    this.emitToRole('reception', 'therapist:status', data);
    this.emitToRole('management', 'therapist:status', data);
  }

  emitTherapistCheckedIn(branchId: string, data: { staffId: string; employeeCode: string; fullName: string }) {
    this.emitToBranch(branchId, 'therapist:checked-in', data);
    this.emitToRoom('therapists', 'therapist:checked-in', data);
    this.emitToRole('reception', 'therapist:checked-in', data);
  }

  emitTherapistCheckedOut(branchId: string, data: { staffId: string }) {
    this.emitToBranch(branchId, 'therapist:checked-out', data);
    this.emitToRoom('therapists', 'therapist:checked-out', data);
    this.emitToRole('reception', 'therapist:checked-out', data);
  }

  // Rotation queue events
  emitRotationUpdated(branchId: string, therapists: Array<{ id: string; rotationPosition: number; fullName: string }>) {
    this.emitToBranch(branchId, 'rotation:updated', { therapists });
    this.emitToRoom('rotation', 'rotation:updated', { therapists });
    this.emitToRole('reception', 'rotation:updated', { therapists });
  }

  emitRotationNextChanged(branchId: string, nextTherapistId: string, nextTherapistName: string) {
    this.emitToBranch(branchId, 'rotation:next-changed', { nextTherapistId, nextTherapistName });
    this.emitToRoom('rotation', 'rotation:next-changed', { nextTherapistId, nextTherapistName });
    this.emitToRole('reception', 'rotation:next-changed', { nextTherapistId, nextTherapistName });
  }

  // Appointment events
  emitAppointmentStatus(branchId: string, data: { appointmentId: string; status: string; therapistId?: string; roomId?: string | null }) {
    this.emitToBranch(branchId, 'appointment:status', data);
    this.emitToRoom('appointments', 'appointment:status', data);
    this.emitToRole('reception', 'appointment:status', data);
    this.emitToRole('therapist', 'appointment:status', data);
  }

  emitAppointmentCreated(branchId: string, appointment: any) {
    this.emitToBranch(branchId, 'appointment:created', { appointment });
    this.emitToRoom('appointments', 'appointment:created', { appointment });
    this.emitToRole('reception', 'appointment:created', { appointment });
    this.emitToRole('therapist', 'appointment:created', { appointment });
  }

  emitAppointmentUpdated(branchId: string, appointment: any) {
    this.emitToBranch(branchId, 'appointment:updated', { appointment });
    this.emitToRoom('appointments', 'appointment:updated', { appointment });
    this.emitToRole('reception', 'appointment:updated', { appointment });
    this.emitToRole('therapist', 'appointment:updated', { appointment });
  }

  emitAppointmentDeleted(branchId: string, appointmentId: string) {
    this.emitToBranch(branchId, 'appointment:deleted', { appointmentId });
    this.emitToRoom('appointments', 'appointment:deleted', { appointmentId });
    this.emitToRole('reception', 'appointment:deleted', { appointmentId });
  }

  // Cash session events
  emitCashSessionOpened(branchId: string, session: any) {
    this.emitToBranch(branchId, 'cashSession:opened', { session });
    this.emitToRoom('cash-session', 'cashSession:opened', { session });
    this.emitToRole('management', 'cashSession:opened', { session });
  }

  emitCashSessionClosed(branchId: string, session: any) {
    this.emitToBranch(branchId, 'cashSession:closed', { session });
    this.emitToRoom('cash-session', 'cashSession:closed', { session });
    this.emitToRole('management', 'cashSession:closed', { session });
  }

  emitCashSessionMovement(branchId: string, movement: any) {
    this.emitToBranch(branchId, 'cashSession:movement', { movement });
    this.emitToRoom('cash-session', 'cashSession:movement', { movement });
    this.emitToRole('management', 'cashSession:movement', { movement });
  }

  // POS/Order events
  emitOrderCreated(branchId: string, order: any) {
    this.emitToBranch(branchId, 'order:created', { order });
    this.emitToRoom('pos', 'order:created', { order });
    this.emitToRole('reception', 'order:created', { order });
    this.emitToRole('management', 'order:created', { order });
  }

  emitOrderPaid(branchId: string, orderId: string, amount: number, method: string) {
    this.emitToBranch(branchId, 'order:paid', { orderId, amount, method });
    this.emitToRoom('pos', 'order:paid', { orderId, amount, method });
    this.emitToRole('management', 'order:paid', { orderId, amount, method });
  }

  // Expense events
  emitExpenseCreated(branchId: string, expense: any) {
    this.emitToBranch(branchId, 'expense:created', { expense });
    this.emitToRole('management', 'expense:created', { expense });
  }

  emitExpenseUpdated(branchId: string, expense: any) {
    this.emitToBranch(branchId, 'expense:updated', { expense });
    this.emitToRole('management', 'expense:updated', { expense });
  }

  emitExpenseDeleted(branchId: string, expenseId: string) {
    this.emitToBranch(branchId, 'expense:deleted', { expenseId });
    this.emitToRole('management', 'expense:deleted', { expenseId });
  }

  // Inventory events
  emitStockUpdated(branchId: string, data: { productId: string; quantity: number; movementType: string }) {
    this.emitToBranch(branchId, 'stock:updated', data);
    this.emitToRoom('inventory', 'stock:updated', data);
    this.emitToRole('management', 'stock:updated', data);
  }

  emitStockLow(branchId: string, data: { productId: string; productName: string; currentStock: number; minLevel: number }) {
    this.emitToBranch(branchId, 'stock:low', data);
    this.emitToRoom('inventory', 'stock:low', data);
    this.emitToRole('management', 'stock:low', data);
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