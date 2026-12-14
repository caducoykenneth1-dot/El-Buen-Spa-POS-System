export interface QueueOwner {
  creatorId?: string;
  branchId?: string;
}

export interface QueueIdentity {
  id: string;
  branchId: string;
}

export function belongsToQueueIdentity(item: QueueOwner, identity: QueueIdentity): boolean;
export function queueItemsForOtherIdentity<T extends QueueOwner>(
  items: T[],
  identity: QueueIdentity,
): T[];
