export interface PaginationOptions {
  page: number;
  limit: number;
  skip: number;
}

export function normalizePagination(
  page: number | undefined,
  limit: number | undefined,
  defaultLimit: number,
): PaginationOptions {
  const normalizedPage =
    typeof page === 'number' && Number.isSafeInteger(page) && page > 0 ? page : 1;
  const normalizedLimit =
    typeof limit === 'number' && Number.isSafeInteger(limit) && limit > 0 ? limit : defaultLimit;

  return {
    page: normalizedPage,
    limit: normalizedLimit,
    skip: (normalizedPage - 1) * normalizedLimit,
  };
}
