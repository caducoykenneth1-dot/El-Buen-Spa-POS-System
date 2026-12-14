export function belongsToQueueIdentity(item, identity) {
  return item.creatorId === identity.id && item.branchId === identity.branchId;
}

export function queueItemsForOtherIdentity(items, identity) {
  return items.filter((item) => !belongsToQueueIdentity(item, identity));
}
