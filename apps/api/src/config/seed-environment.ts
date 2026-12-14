export function assertSeedAllowed(nodeEnv = process.env.NODE_ENV): void {
  if (nodeEnv === 'production') {
    throw new Error('Database seeding is disabled when NODE_ENV=production');
  }
}
