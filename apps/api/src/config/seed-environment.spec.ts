import { assertSeedAllowed } from './seed-environment';

describe('assertSeedAllowed', () => {
  it('refuses to seed production', () => {
    expect(() => assertSeedAllowed('production')).toThrow(
      'Database seeding is disabled when NODE_ENV=production',
    );
  });

  it('allows non-production environments', () => {
    expect(() => assertSeedAllowed('development')).not.toThrow();
    expect(() => assertSeedAllowed('test')).not.toThrow();
  });
});
