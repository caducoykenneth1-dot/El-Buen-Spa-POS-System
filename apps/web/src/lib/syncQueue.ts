import { db, SyncQueueItem } from './db';
import api from './api';
import { useAuthStore } from '../stores/authStore';
import { belongsToQueueIdentity } from './offlineQueuePolicy.js';

const MAX_RETRIES = 5;

let isProcessing = false;
let onlineListenerAdded = false;

export function addToQueue<T extends object>(
  operation: 'create' | 'update' | 'delete',
  entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'staff' | 'clients' | 'clientPackages' | 'clientNotes' | 'clientConsents' | 'packageDefinitions' | 'products' | 'stockLevels' | 'stockMovements' | 'expenses',
  entityId: string,
  data: T
): Promise<number> {
  const user = useAuthStore.getState().user;
  if (!user) throw new Error('Cannot queue offline work without an authenticated user');
  const queueItem: Omit<SyncQueueItem, 'id'> = {
    operation,
    entity,
    entityId,
    data: Object.fromEntries(Object.entries(data)),
    timestamp: Date.now(),
    retries: 0,
    creatorId: user.id,
    branchId: user.branchId,
  };

  return db.syncQueue.add(queueItem as SyncQueueItem);
}

async function getTable(entity: string) {
  switch (entity) {
    case 'appointments':
      return db.appointments;
    case 'orders':
      return db.orders;
    case 'cashSessions':
      return db.cashSessions;
    case 'attendance':
      return db.attendance;
    case 'staff':
      return db.staff;
    case 'clients':
      return db.clients;
    case 'clientPackages':
      return db.clientPackages;
    case 'clientNotes':
      return db.clientNotes;
    case 'clientConsents':
      return db.clientConsents;
    case 'packageDefinitions':
      return db.packageDefinitions;
    case 'products':
      return db.products;
    case 'stockLevels':
      return db.stockLevels;
    case 'stockMovements':
      return db.stockMovements;
    case 'expenses':
      return db.expenses;
    default:
      throw new Error(`Unknown entity: ${entity}`);
  }
}

async function processQueueItem(item: SyncQueueItem): Promise<boolean> {
  const { id, operation, entity, entityId, data, retries } = item;
  const user = useAuthStore.getState().user;
  if (!user || !belongsToQueueIdentity(item, user)) return false;

  try {
    let response: any;

    switch (entity) {
      case 'appointments':
        response = await processAppointment(operation, entityId, data);
        break;
      case 'orders':
        response = await processOrder(operation, entityId, data);
        break;
      case 'cashSessions':
        response = await processCashSession(operation, entityId, data);
        break;
      case 'attendance':
        response = await processAttendance(operation, entityId, data);
        break;
      case 'staff':
        response = await processStaff(operation, entityId, data);
        break;
      case 'clients':
        response = await processClient(operation, entityId, data);
        break;
      case 'clientPackages':
        response = await processClientPackage(operation, entityId, data);
        break;
      case 'clientNotes':
        response = await processClientNote(operation, entityId, data);
        break;
      case 'clientConsents':
        response = await processClientConsent(operation, entityId, data);
        break;
      case 'packageDefinitions':
        response = await processPackageDefinition(operation, entityId, data);
        break;
      case 'products':
        response = await processProduct(operation, entityId, data);
        break;
      case 'stockLevels':
        response = await processStockLevel(operation, entityId, data);
        break;
      case 'stockMovements':
        response = await processStockMovement(operation, entityId, data);
        break;
      case 'expenses':
        response = await processExpense(operation, entityId, data);
        break;
      default:
        throw new Error(`Unknown entity: ${entity}`);
    }

    // On success, remove from queue and mark local entity as synced
    if (id) {
      await db.syncQueue.delete(id);
    }
    const table = await getTable(entity);
    await table.update(entityId, { synced: true });

    // Handle server conflict resolution
    if (response?.conflict) {
      await handleConflict(entity, entityId, response.serverData);
    }

    return true;
  } catch (error: any) {
    // Update retry count and error
    if (id) {
      const newRetries = retries + 1;
      if (newRetries >= MAX_RETRIES) {
        // Max retries reached, keep in queue but mark as failed
        await db.syncQueue.update(id, {
          retries: newRetries,
          lastError: error.message || 'Unknown error',
        });
        // Notify user of persistent sync failure
        notifySyncFailure(entity, entityId, error);
      } else {
        await db.syncQueue.update(id, {
          retries: newRetries,
          lastError: error.message || 'Unknown error',
        });
      }
    }
    return false;
  }
}

async function processAppointment(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/appointments', data);
    case 'update': {
      switch (data.status) {
        case 'ARRIVED':
          return api.post(`/appointments/${entityId}/check-in`);
        case 'IN_SERVICE':
          return api.post(`/appointments/${entityId}/start-service`);
        case 'COMPLETED':
          return api.post(`/appointments/${entityId}/complete`);
        case 'CANCELLED':
          return api.post(`/appointments/${entityId}/cancel`, {
            reason: data.cancelReason || data.reason || 'Cancelled while offline',
          });
        case 'NO_SHOW':
          return api.post(`/appointments/${entityId}/no-show`);
        case 'BOOKED':
        case 'CONFIRMED':
          return api.post(`/appointments/${entityId}/status`, {
            status: data.status,
            reason: data.cancelReason || data.reason,
          });
        default:
          return api.patch(`/appointments/${entityId}`, data);
      }
    }
    case 'delete':
      return api.delete(`/appointments/${entityId}`);
  }
}

async function processOrder(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      if (data.orderId) return api.post('/payments', data);
      return api.post('/orders', data);
    case 'update':
      return api.patch(`/orders/${entityId}`, data);
    case 'delete':
      return api.delete(`/orders/${entityId}`);
  }
}

async function processCashSession(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      if (data.cashSessionId) {
        const { cashSessionId, ...movement } = data;
        return api.post(`/cash-sessions/${cashSessionId}/movements`, movement);
      }
      return api.post('/cash-sessions/open', data);
    case 'update':
      return api.post(`/cash-sessions/${entityId}/close`, { actualCash: data.actualCash });
    case 'delete':
      return api.delete(`/cash-sessions/${entityId}`);
  }
}

async function processAttendance(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/attendance/check-in', data);
    case 'update':
      return api.patch(`/attendance/${entityId}`, data);
    case 'delete':
      return api.delete(`/attendance/${entityId}`);
  }
}

async function processStaff(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/staff', data);
    case 'update':
      return api.patch(`/staff/${entityId}`, data);
    case 'delete':
      return api.delete(`/staff/${entityId}`);
  }
}

async function processClient(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/clients', data);
    case 'update':
      return api.patch(`/clients/${entityId}`, data);
    case 'delete':
      return api.delete(`/clients/${entityId}`);
  }
}

async function processClientPackage(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/packages/purchase', data);
    case 'update':
      if (data._syncAction === 'use-session') {
        const payload = { ...data };
        delete payload._syncAction;
        return api.post(`/packages/${entityId}/use-session`, payload);
      }
      throw new Error('Unsupported client package sync operation');
    default:
      throw new Error(`Unsupported client package operation: ${operation}`);
    case 'delete':
      return api.delete(`/packages/${entityId}`);
  }
}

async function processClientNote(operation: string, entityId: string, data: any) {
  // Note: The API uses /clients/:id/notes for creating notes
  // For offline, we need to know the clientId
  const clientId = data.clientId;
  const payload = { ...data };
  delete payload.clientId;
  switch (operation) {
    case 'create':
      return api.post(`/clients/${clientId}/notes`, payload);
    case 'update':
      // Notes are typically not updated, but if needed
      return api.patch(`/clients/${clientId}/notes/${entityId}`, payload);
    case 'delete':
      return api.delete(`/clients/${clientId}/notes/${entityId}`);
  }
}

async function processClientConsent(operation: string, entityId: string, data: any) {
  const clientId = data.clientId;
  const payload = { ...data };
  delete payload.clientId;
  switch (operation) {
    case 'create':
      return api.post(`/clients/${clientId}/consents`, payload);
    case 'update':
      return api.patch(`/clients/${clientId}/consents/${entityId}`, payload);
    case 'delete':
      return api.delete(`/clients/${clientId}/consents/${entityId}`);
  }
}

async function processPackageDefinition(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/packages/definitions', data);
    case 'update':
      return api.patch(`/packages/definitions/${entityId}`, data);
    case 'delete':
      return api.delete(`/packages/definitions/${entityId}`);
  }
}

async function processProduct(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/products', data);
    case 'update':
      return api.patch(`/products/${entityId}`, data);
    case 'delete':
      return api.delete(`/products/${entityId}`);
  }
}

async function processStockLevel(operation: string, entityId: string, data: any) {
  // Stock levels are typically updated via stock movements, not directly
  // But we support syncing them if needed
  switch (operation) {
    case 'create':
      return api.post('/stock', data);
    case 'update':
      return api.patch(`/stock/${entityId}`, data);
    case 'delete':
      return api.delete(`/stock/${entityId}`);
  }
}

async function processStockMovement(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/stock/movements', data);
    case 'update':
      return api.patch(`/stock/movements/${entityId}`, data);
    case 'delete':
      return api.delete(`/stock/movements/${entityId}`);
  }
}

async function processExpense(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/expenses', data);
    case 'update':
      return api.patch(`/expenses/${entityId}`, data);
    case 'delete':
      return api.delete(`/expenses/${entityId}`);
  }
}

async function handleConflict(entity: string, entityId: string, serverData: any): Promise<void> {
  // Server wins strategy: update local with server data
  const table = await getTable(entity);
  await table.update(entityId, {
    ...serverData,
    synced: true,
  });

  // Notify user of conflict resolution
  notifyConflict(entity, entityId, serverData);
}

function notifyConflict(entity: string, entityId: string, serverData: any): void {
  // Dispatch custom event for UI to handle
  window.dispatchEvent(new CustomEvent('sync-conflict', {
    detail: { entity, entityId, serverData, resolution: 'server-wins' },
  }));

  // Also show a toast/notification
  console.warn(`Sync conflict resolved (server wins): ${entity}/${entityId}`);
}

function notifySyncFailure(entity: string, entityId: string, error: any): void {
  window.dispatchEvent(new CustomEvent('sync-failure', {
    detail: { entity, entityId, error: error.message },
  }));

  console.error(`Sync failed after max retries: ${entity}/${entityId}`, error);
}

export async function processQueue(): Promise<void> {
  if (isProcessing || !navigator.onLine) return;
  const user = useAuthStore.getState().user;
  if (!user) return;

  isProcessing = true;

  try {
    const pendingItems = await db.syncQueue
      .where('creatorId')
      .equals(user.id)
      .filter((item) => belongsToQueueIdentity(item, user))
      .sortBy('timestamp');

    for (const item of pendingItems) {
      if (!navigator.onLine) break;
      await processQueueItem(item);
      // Small delay between items to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } finally {
    isProcessing = false;
  }
}

export function setupSyncListeners(): void {
  if (onlineListenerAdded) return;

  window.addEventListener('online', () => {
    console.log('Back online, processing sync queue...');
    processQueue();
  });

  // Also process periodically when online
  setInterval(() => {
    if (navigator.onLine && !isProcessing) {
      processQueue();
    }
  }, 60000); // Every minute

  onlineListenerAdded = true;
}

// Initialize sync listeners
setupSyncListeners();

export { isProcessing };
