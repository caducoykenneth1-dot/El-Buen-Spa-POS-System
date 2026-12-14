import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { belongsToQueueIdentity, queueItemsForOtherIdentity } from './offlineQueuePolicy.js';

describe('offline queue identity policy', () => {
  const identity = { id: 'user-1', branchId: 'branch-1' };

  it('only considers work from the same user and branch eligible', () => {
    assert.equal(belongsToQueueIdentity(
      { creatorId: 'user-1', branchId: 'branch-1' },
      identity,
    ), true);
    assert.equal(belongsToQueueIdentity(
      { creatorId: 'user-1', branchId: 'branch-2' },
      identity,
    ), false);
    assert.equal(belongsToQueueIdentity({}, identity), false);
  });

  it('identifies mismatched and legacy unbound work for explicit account-switch handling', () => {
    const items = [
      { id: 1, creatorId: 'user-1', branchId: 'branch-1' },
      { id: 2, creatorId: 'user-2', branchId: 'branch-1' },
      { id: 3 },
    ];

    assert.deepEqual(queueItemsForOtherIdentity(items, identity), [items[1], items[2]]);
  });
});
