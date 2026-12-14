import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/authStore';
import { addToQueue } from './syncQueue';

const API_URL = import.meta.env.VITE_API_URL ?? '';

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 403 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('api-forbidden', {
        detail: {
          method: originalRequest.method,
          url: originalRequest.url,
        },
      }));
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${token}`;
          }
          return api(originalRequest);
        }).catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = useAuthStore.getState().refreshToken;
        if (!refreshToken) throw new Error('No refresh token');

        const response = await axios.post(
          `${API_URL}/api/auth/refresh`,
          { refreshToken }
        );

        const { accessToken, refreshToken: newRefreshToken } = response.data;
        useAuthStore.getState().setTokens(accessToken, newRefreshToken);

        processQueue(null, accessToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }

        return api(originalRequest);
      } catch (err) {
        processQueue(err, null);
        await useAuthStore.getState().logout().catch((cleanupError) => {
          console.error('Failed to clear private local data after session expiry', cleanupError);
        });
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// Offline-first mutation helper
export interface OfflineMutationOptions<T> {
  entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'staff' | 'clients' | 'clientPackages' | 'clientNotes' | 'clientConsents' | 'packageDefinitions' | 'products' | 'stockLevels' | 'stockMovements' | 'expenses';
  operation: 'create' | 'update' | 'delete';
  entityId: string;
  data: T;
  queueData?: Record<string, unknown>;
  apiCall: () => Promise<any>;
  onSuccess?: (serverData: any) => void;
  onOffline?: (localData: T) => void;
}

export async function offlineMutation<T>({
  entity,
  operation,
  entityId,
  data,
  queueData,
  apiCall,
  onSuccess,
  onOffline,
}: OfflineMutationOptions<T>): Promise<{ offline: boolean; data: any }> {
  // First, save to IndexedDB and add to sync queue
  const localData = {
    id: entityId,
    ...data,
    synced: false,
    createdAt: new Date().toISOString(),
  };

  // Try the API call
  try {
    const response = await apiCall();

    // Mark as synced locally
    const { db } = await import('./db');
    await (db as any)[entity].update(entityId, { synced: true });

    if (onSuccess) onSuccess(response.data);

    return { offline: false, data: response.data };
  } catch (error: any) {
    // Check if it's a network error
    const isNetworkError =
      !navigator.onLine ||
      error.code === 'ERR_NETWORK' ||
      error.message?.includes('Network Error') ||
      error.message?.includes('Failed to fetch') ||
      (error.response?.status === 0);

    if (isNetworkError) {
      const syncPayload = queueData ?? data;
      if (typeof syncPayload !== 'object' || syncPayload === null || Array.isArray(syncPayload)) {
        throw new TypeError('Offline mutations require an object payload');
      }

      // Save to IndexedDB
      const { db } = await import('./db');
      await (db as any)[entity].put(localData);

      // Add to sync queue
      await addToQueue(operation, entity, entityId, syncPayload);

      if (onOffline) onOffline(localData);

      return { offline: true, data: localData };
    }

    // Re-throw non-network errors
    throw error;
  }
}

export default api;
