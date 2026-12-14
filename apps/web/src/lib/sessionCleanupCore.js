export const SESSION_DATA_TABLE_NAMES = Object.freeze([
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
]);

export async function clearSessionDataFromDatabase(database, tables, cacheStorage) {
  await database.transaction('rw', tables, async () => {
    for (const table of tables) {
      await table.clear();
    }
  });

  if (cacheStorage) {
    await cacheStorage.delete('api-cache');
  }
}
