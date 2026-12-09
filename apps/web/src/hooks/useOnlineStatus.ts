import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

interface OnlineStatus {
  isOnline: boolean;
  wasOffline: boolean;
  lastCheck: Date | null;
}

export function useOnlineStatus(): OnlineStatus {
  const [status, setStatus] = useState<OnlineStatus>({
    isOnline: navigator.onLine,
    wasOffline: false,
    lastCheck: null,
  });

  const checkOnline = useCallback(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      await api.head('/health', { signal: controller.signal });
      setStatus(prev => ({
        ...prev,
        isOnline: true,
        wasOffline: prev.wasOffline || !prev.isOnline,
        lastCheck: new Date(),
      }));
    } catch {
      setStatus(prev => ({
        ...prev,
        isOnline: false,
        lastCheck: new Date(),
      }));
    } finally {
      clearTimeout(timeoutId);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setStatus(prev => ({
        ...prev,
        isOnline: true,
        wasOffline: prev.wasOffline || !prev.isOnline,
        lastCheck: new Date(),
      }));
      checkOnline();
    };

    const handleOffline = () => {
      setStatus(prev => ({
        ...prev,
        isOnline: false,
        lastCheck: new Date(),
      }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    checkOnline();

    // Periodic check every 30 seconds
    const interval = setInterval(checkOnline, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [checkOnline]);

  return status;
}