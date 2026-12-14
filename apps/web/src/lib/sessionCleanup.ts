import { db, SyncQueueItem } from './db';
import { QueueIdentity, queueItemsForOtherIdentity } from './offlineQueuePolicy.js';
import {
  clearSessionDataFromDatabase,
  SESSION_DATA_TABLE_NAMES,
} from './sessionCleanupCore.js';

export async function clearSensitiveSessionData(): Promise<void> {
  const tables = SESSION_DATA_TABLE_NAMES.map((tableName) => db[tableName]);
  await clearSessionDataFromDatabase(
    db,
    tables,
    typeof caches === 'undefined' ? undefined : caches,
  );
}

export async function getQueueItemsForOtherIdentity(
  identity: QueueIdentity,
): Promise<SyncQueueItem[]> {
  const items = await db.syncQueue.toArray();
  return queueItemsForOtherIdentity(items, identity);
}

export async function discardQueueItems(items: SyncQueueItem[]): Promise<void> {
  const ids = items.flatMap((item) => item.id === undefined ? [] : [item.id]);
  await db.syncQueue.bulkDelete(ids);
}
