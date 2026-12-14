type SecurityEnvironment = {
  JWT_SECRET?: string;
  REFRESH_TOKEN_SECRET?: string;
  NODE_ENV?: string;
};

const PLACEHOLDER_PATTERN = /replace_with|change_me|default_secret|your-super-secret/i;

function isStrongSecret(value: string | undefined): value is string {
  return Boolean(
    value &&
    value.length >= 32 &&
    !PLACEHOLDER_PATTERN.test(value) &&
    new Set(value).size >= 12,
  );
}

export function assertSecurityEnvironment(environment: SecurityEnvironment = process.env): void {
  const jwtSecret = environment.JWT_SECRET?.trim();
  const refreshSecret = environment.REFRESH_TOKEN_SECRET?.trim();

  if (!isStrongSecret(jwtSecret)) {
    throw new Error('JWT_SECRET must be configured with a unique random value of at least 32 characters');
  }
  if (!isStrongSecret(refreshSecret)) {
    throw new Error('REFRESH_TOKEN_SECRET must be configured with a unique random value of at least 32 characters');
  }
  if (jwtSecret === refreshSecret) {
    throw new Error('JWT_SECRET and REFRESH_TOKEN_SECRET must be different values');
  }
}

export function shouldExposeSwagger(nodeEnv = process.env.NODE_ENV): boolean {
  return nodeEnv !== 'production';
}
