import { useEffect, useRef, useState, useCallback } from 'react';
import io, { type Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { useWebSocketContext } from '../components/WebSocketContext';

const API_URL = import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' ? window.location.origin : '');
const WS_URL = `${API_URL}/ws`;
const subscriptionMap: Record<string, string> = {
  'therapist:status': 'subscribe:therapists',
  'therapist:checked-in': 'subscribe:therapists',
  'therapist:checked-out': 'subscribe:therapists',
  'rotation:updated': 'subscribe:rotation',
  'rotation:next-changed': 'subscribe:rotation',
  'appointment:status': 'subscribe:appointments',
  'appointment:created': 'subscribe:appointments',
  'appointment:updated': 'subscribe:appointments',
  'appointment:deleted': 'subscribe:appointments',
  'cashSession:opened': 'subscribe:cash-session',
  'cashSession:closed': 'subscribe:cash-session',
  'cashSession:movement': 'subscribe:cash-session',
  'order:created': 'subscribe:pos',
  'order:paid': 'subscribe:pos',
  'stock:updated': 'subscribe:inventory',
  'stock:low': 'subscribe:inventory',
};

export interface WSMessage<T = any> {
  event: string;
  data: T;
}

export interface TherapistStatusEvent {
  staffId: string;
  status: string;
  timeIn?: string | null;
  timeOut?: string | null;
}

export interface TherapistCheckedInEvent {
  staffId: string;
  employeeCode: string;
  fullName: string;
}

export interface TherapistCheckedOutEvent {
  staffId: string;
}

export interface RotationUpdatedEvent {
  therapists: Array<{ id: string; rotationPosition: number; fullName: string }>;
}

export interface RotationNextChangedEvent {
  nextTherapistId: string;
  nextTherapistName: string;
}

export interface AppointmentStatusEvent {
  appointmentId: string;
  status: string;
  therapistId?: string;
  roomId?: string;
}

export interface CashSessionEvent {
  session: any;
}

export interface CashSessionMovementEvent {
  movement: any;
}

export interface OrderEvent {
  order: any;
}

export interface OrderPaidEvent {
  orderId: string;
  amount: number;
  method: string;
}

export interface StockEvent {
  productId: string;
  quantity: number;
  movementType: string;
}

export interface StockLowEvent {
  productId: string;
  productName: string;
  currentStock: number;
  minLevel: number;
}

export interface NotificationEvent {
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

type EventHandler<T> = (data: T) => void;

interface UseWebSocketOptions {
  autoConnect?: boolean;
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onError?: (error: Error) => void;
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const { autoConnect = true, onConnect, onDisconnect, onError } = options;
  const { accessToken, isAuthenticated } = useAuthStore();
  const socketRef = useRef<Socket | null>(null);
  const callbacksRef = useRef({ onConnect, onDisconnect, onError });
  callbacksRef.current = { onConnect, onDisconnect, onError };
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<Error | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 5;
  const handlersRef = useRef<Map<string, Set<EventHandler<any>>>>(new Map());

  const connect = useCallback(() => {
    if (!isAuthenticated || !accessToken) return;
    if (socketRef.current) return;

    const socket = io(WS_URL, {
      auth: { token: accessToken },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });

    socket.on('connect', () => {
      console.log('[WebSocket] Connected:', socket.id);
      setIsConnected(true);
      setConnectionError(null);
      reconnectAttemptsRef.current = 0;
      const activeSubscriptions = new Set(
        Array.from(handlersRef.current.keys())
          .map((event) => subscriptionMap[event])
          .filter((event): event is string => Boolean(event)),
      );
      activeSubscriptions.forEach((event) => socket.emit(event));
      callbacksRef.current.onConnect?.();
    });

    socket.on('disconnect', (reason: string) => {
      console.log('[WebSocket] Disconnected:', reason);
      setIsConnected(false);
      callbacksRef.current.onDisconnect?.(reason);
    });

    socket.on('connect_error', (error: Error) => {
      console.error('[WebSocket] Connection error:', error);
      setConnectionError(error);
      // Only call onError if not reconnecting (to avoid spurious toasts during reconnection)
      if (reconnectAttemptsRef.current === 0) {
        callbacksRef.current.onError?.(error);
      }
    });

    socket.on('reconnect_attempt', (attemptNumber: number) => {
      reconnectAttemptsRef.current = attemptNumber;
      console.log('[WebSocket] Reconnecting...', attemptNumber);
    });

    socket.on('reconnect', (attemptNumber: number) => {
      console.log('[WebSocket] Reconnected after', attemptNumber, 'attempts');
      setIsConnected(true);
      setConnectionError(null);
      reconnectAttemptsRef.current = 0;
    });

    socket.on('reconnect_failed', () => {
      console.error('[WebSocket] Reconnection failed');
      setConnectionError(new Error('Reconnection failed'));
      callbacksRef.current.onError?.(new Error('Reconnection failed after multiple attempts'));
    });

    // Forward all events to registered handlers
    socket.onAny((eventName: string, ...args: unknown[]) => {
      const handlers = handlersRef.current.get(eventName);
      if (handlers) {
        const data = args[0];
        handlers.forEach((handler) => {
          try {
            handler(data);
          } catch (err) {
            console.error(`[WebSocket] Handler error for ${eventName}:`, err);
          }
        });
      }
    });

    socketRef.current = socket;
  }, [isAuthenticated, accessToken]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  const subscribe = useCallback(<T>(event: string, handler: EventHandler<T>) => {
    if (!handlersRef.current.has(event)) {
      handlersRef.current.set(event, new Set());
    }
    handlersRef.current.get(event)!.add(handler);

    // Send subscription message to server if needed
    const subEvent = subscriptionMap[event];
    if (subEvent && socketRef.current?.connected) {
      socketRef.current.emit(subEvent);
    }

    // Return unsubscribe function
    return () => {
      handlersRef.current.get(event)?.delete(handler);
      if (handlersRef.current.get(event)?.size === 0) {
        handlersRef.current.delete(event);
      }
    };
  }, []);

  const emit = useCallback((event: string, data: unknown) => {
    socketRef.current?.emit(event, data);
  }, []);

  // Auto-connect on auth change
  useEffect(() => {
    if (autoConnect && isAuthenticated && accessToken) {
      connect();
    } else if (!isAuthenticated) {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [isAuthenticated, accessToken, autoConnect, connect, disconnect]);

  return {
    socket: socketRef.current,
    isConnected,
    connectionError,
    connect,
    disconnect,
    subscribe,
    emit,
  };
}

// Convenience hooks for specific event types
export function useTherapistStatus(onStatus: (data: TherapistStatusEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => subscribe('therapist:status', onStatus), [subscribe, onStatus]);
}

export function useTherapistCheckIn(onCheckIn: (data: TherapistCheckedInEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => subscribe('therapist:checked-in', onCheckIn), [subscribe, onCheckIn]);
}

export function useTherapistCheckOut(onCheckOut: (data: TherapistCheckedOutEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => subscribe('therapist:checked-out', onCheckOut), [subscribe, onCheckOut]);
}

export function useRotationQueue(onUpdated: (data: RotationUpdatedEvent) => void, onNextChanged?: (data: RotationNextChangedEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => subscribe('rotation:updated', onUpdated), [subscribe, onUpdated]);
  useEffect(() => onNextChanged && subscribe('rotation:next-changed', onNextChanged), [subscribe, onNextChanged]);
}

export function useAppointmentStatus(onStatus: (data: AppointmentStatusEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => subscribe('appointment:status', onStatus), [subscribe, onStatus]);
}

export function useCashSession(onOpened?: (data: CashSessionEvent) => void, onClosed?: (data: CashSessionEvent) => void, onMovement?: (data: CashSessionMovementEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => onOpened && subscribe('cashSession:opened', onOpened), [subscribe, onOpened]);
  useEffect(() => onClosed && subscribe('cashSession:closed', onClosed), [subscribe, onClosed]);
  useEffect(() => onMovement && subscribe('cashSession:movement', onMovement), [subscribe, onMovement]);
}

export function usePOSOrders(onCreated?: (data: OrderEvent) => void, onPaid?: (data: OrderPaidEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => onCreated && subscribe('order:created', onCreated), [subscribe, onCreated]);
  useEffect(() => onPaid && subscribe('order:paid', onPaid), [subscribe, onPaid]);
}

export function useInventoryStock(onUpdated?: (data: StockEvent) => void, onLow?: (data: StockLowEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => onUpdated && subscribe('stock:updated', onUpdated), [subscribe, onUpdated]);
  useEffect(() => onLow && subscribe('stock:low', onLow), [subscribe, onLow]);
}

export function useNotifications(onNotification: (data: NotificationEvent) => void) {
  const { subscribe } = useWebSocketContext();
  useEffect(() => subscribe('system:notification', onNotification), [subscribe, onNotification]);
}