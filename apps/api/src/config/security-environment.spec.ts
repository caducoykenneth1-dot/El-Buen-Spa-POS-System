import { assertSecurityEnvironment, shouldExposeSwagger } from './security-environment';

describe('security environment', () => {
  it('requires distinct random secrets of at least 32 characters', () => {
    expect(() => assertSecurityEnvironment({
      JWT_SECRET: 'short',
      REFRESH_TOKEN_SECRET: 'another-short',
    })).toThrow('JWT_SECRET must be configured');

    expect(() => assertSecurityEnvironment({
      JWT_SECRET: '0123456789abcdef0123456789abcdef',
      REFRESH_TOKEN_SECRET: '0123456789abcdef0123456789abcdef',
    })).toThrow('must be different');

    expect(() => assertSecurityEnvironment({
      JWT_SECRET: 'a'.repeat(64),
      REFRESH_TOKEN_SECRET: '0123456789abcdef0123456789abcdef',
    })).toThrow('JWT_SECRET must be configured');

    expect(() => assertSecurityEnvironment({
      JWT_SECRET: 'replace_with_a_real_random_secret_value_123456789',
      REFRESH_TOKEN_SECRET: 'another_unique_random_secret_value_123456789',
    })).toThrow('JWT_SECRET must be configured');
  });

  it('accepts distinct sufficiently long secrets', () => {
    expect(() => assertSecurityEnvironment({
      JWT_SECRET: '0123456789abcdef0123456789abcdef',
      REFRESH_TOKEN_SECRET: 'fedcba9876543210fedcba9876543210',
    })).not.toThrow();
  });

  it('does not expose Swagger in production', () => {
    expect(shouldExposeSwagger('production')).toBe(false);
    expect(shouldExposeSwagger('development')).toBe(true);
  });
});
