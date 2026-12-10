import { createContext, useContext } from 'react';

export interface WebSocketContextValue {
  isConnected: boolean;
  connectionError: Error | null;
  subscribe: <T>(event: string, handler: (data: T) => void) => () => void;
  emit: (event: string, data: unknown) => void;
}

export const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function useWebSocketContext(): WebSocketContextValue {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocketContext must be used within a WebSocketProvider');
  }
  return context;
}
