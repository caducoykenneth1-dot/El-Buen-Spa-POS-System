import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clearSessionDataFromDatabase,
  SESSION_DATA_TABLE_NAMES,
} from './sessionCleanupCore.js';

describe('session data cleanup', () => {
  it('clears all sensitive stores in one read-write transaction and deletes the API cache', async () => {
    const clearedTables = [];
    const cacheNamesDeleted = [];
    const tables = SESSION_DATA_TABLE_NAMES.map((name) => ({
      clear: async () => {
        clearedTables.push(name);
      },
    }));
    const database = {
      transaction: async (mode, transactionTables, scope) => {
        assert.equal(mode, 'rw');
        assert.deepEqual(transactionTables, tables);
        await scope();
      },
    };
    const cacheStorage = {
      delete: async (name) => {
        cacheNamesDeleted.push(name);
        return true;
      },
    };

    await clearSessionDataFromDatabase(database, tables, cacheStorage);

    assert.deepEqual(clearedTables, SESSION_DATA_TABLE_NAMES);
    assert.deepEqual(cacheNamesDeleted, ['api-cache']);
  });

  it('does not delete the API cache when the IndexedDB transaction fails', async () => {
    const transactionError = new Error('transaction failed');
    let cacheDeleted = false;
    const database = {
      transaction: async () => {
        throw transactionError;
      },
    };
    const cacheStorage = {
      delete: async () => {
        cacheDeleted = true;
        return true;
      },
    };

    await assert.rejects(
      clearSessionDataFromDatabase(database, [], cacheStorage),
      transactionError,
    );
    assert.equal(cacheDeleted, false);
  });
});
