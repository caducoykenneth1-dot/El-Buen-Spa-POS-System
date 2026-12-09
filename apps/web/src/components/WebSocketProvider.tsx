import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useWebSocket, NotificationEvent } from '../hooks/useWebSocket';
import { useAuthStore } from '../stores/authStore';
import { toast } from 'sonner';

interface WebSocketContextValue {
  isConnected: boolean;
  connectionError: Error | null;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function useWebSocketContext() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocketContext must be used within a WebSocketProvider');
  }
  return context;
}

interface WebSocketProviderProps {
  children: ReactNode;
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const { isAuthenticated } = useAuthStore();

  const { isConnected: wsConnected, connectionError: wsError, subscribe } = useWebSocket({
    autoConnect: isAuthenticated,
    onDisconnect: (reason) => {
      if (reason !== 'io client disconnect') {
        toast.warning('Real-time connection lost. Reconnecting...', {
          description: reason,
        });
      }
    },
    onError: (error) => {
      toast.error('Real-time connection error', {
        description: error.message,
      });
    },
  });

  // Subscribe to system notifications for toast messages
  useEffect(() => {
    if (!wsConnected) return;

    const unsubscribe = subscribe<NotificationEvent>('system:notification', (data) => {
      const { type, message } = data;
      switch (type) {
        case 'success':
          toast.success(message);
          break;
        case 'error':
          toast.error(message);
          break;
        case 'warning':
          toast.warning(message);
          break;
        case 'info':
        default:
          toast.info(message);
          break;
      }
    });

    return unsubscribe;
  }, [wsConnected, subscribe]);

  const value: WebSocketContextValue = {
    isConnected: wsConnected,
    connectionError: wsError,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}