import type Dexie, { Table } from 'dexie';

export const SESSION_DATA_TABLE_NAMES: readonly [
  'appointments',
  'orders',
  'cashSessions',
  'attendance',
  'staff',
  'therapists',
  'clients',
  'clientPackages',
  'clientNotes',
  'clientConsents',
  'packageDefinitions',
  'products',
  'stockLevels',
  'stockMovements',
  'expenses',
];

export function clearSessionDataFromDatabase(
  database: Pick<Dexie, 'transaction'>,
  tables: Table[],
  cacheStorage?: Pick<CacheStorage, 'delete'>,
): Promise<void>;
