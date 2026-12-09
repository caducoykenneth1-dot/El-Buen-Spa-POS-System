import { requireStringArray } from './string-array';

describe('requireStringArray', () => {
  it('accepts arrays containing only strings', () => {
    expect(requireStringArray(['service-a', 'service-b'])).toEqual([
      'service-a',
      'service-b',
    ]);
  });

  it('rejects non-array values and arrays containing non-strings', () => {
    expect(() => requireStringArray(null)).toThrow(TypeError);
    expect(() => requireStringArray(['service-a', 1])).toThrow(TypeError);
  });
});
