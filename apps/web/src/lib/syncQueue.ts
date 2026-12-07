import { db, SyncQueueItem } from './db';
import api from './api';

const MAX_RETRIES = 5;

let isProcessing = false;
let onlineListenerAdded = false;

export function addToQueue(
  operation: 'create' | 'update' | 'delete',
  entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'therapists',
  entityId: string,
  data: Record<string, unknown>
): void {
  const queueItem: Omit<SyncQueueItem, 'id'> = {
    operation,
    entity,
    entityId,
    data,
    timestamp: Date.now(),
    retries: 0,
  };

  db.syncQueue.add(queueItem as SyncQueueItem).catch(console.error);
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
    case 'therapists':
      return db.therapists;
    default:
      throw new Error(`Unknown entity: ${entity}`);
  }
}

async function processQueueItem(item: SyncQueueItem): Promise<boolean> {
  const { id, operation, entity, entityId, data, retries } = item;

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
      case 'therapists':
        response = await processTherapist(operation, entityId, data);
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
    case 'update':
      return api.patch(`/appointments/${entityId}`, data);
    case 'delete':
      return api.delete(`/appointments/${entityId}`);
  }
}

async function processOrder(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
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
      return api.post('/cash-sessions', data);
    case 'update':
      return api.patch(`/cash-sessions/${entityId}`, data);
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

async function processTherapist(operation: string, entityId: string, data: any) {
  switch (operation) {
    case 'create':
      return api.post('/staff', data);
    case 'update':
      return api.patch(`/staff/${entityId}`, data);
    case 'delete':
      return api.delete(`/staff/${entityId}`);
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

  isProcessing = true;

  try {
    const pendingItems = await db.syncQueue
      .orderBy('timestamp')
      .toArray();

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