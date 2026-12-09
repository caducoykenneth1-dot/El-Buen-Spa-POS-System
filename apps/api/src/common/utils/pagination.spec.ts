import { normalizePagination } from './pagination';

describe('normalizePagination', () => {
  it('uses defaults for missing or invalid values', () => {
    expect(normalizePagination(undefined, Number.NaN, 50)).toEqual({
      page: 1,
      limit: 50,
      skip: 0,
    });
  });

  it('calculates the offset for valid values', () => {
    expect(normalizePagination(3, 25, 50)).toEqual({
      page: 3,
      limit: 25,
      skip: 50,
    });
  });
});
