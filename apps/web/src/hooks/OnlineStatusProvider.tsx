import { createContext, useContext, ReactNode } from 'react';
import { useOnlineStatus } from './useOnlineStatus';

interface OnlineStatus {
  isOnline: boolean;
  wasOffline: boolean;
  lastCheck: Date | null;
}

const OnlineStatusContext = createContext<OnlineStatus | null>(null);

export function OnlineStatusProvider({ children }: { children: ReactNode }) {
  const status = useOnlineStatus();
  return (
    <OnlineStatusContext.Provider value={status}>
      {children}
    </OnlineStatusContext.Provider>
  );
}

export function useOnlineStatusContext(): OnlineStatus {
  const context = useContext(OnlineStatusContext);
  if (!context) {
    throw new Error('useOnlineStatusContext must be used within OnlineStatusProvider');
  }
  return context;
}