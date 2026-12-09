function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function requireStringArray(value: unknown): string[] {
  if (!isStringArray(value)) {
    throw new TypeError('Expected a JSON array containing only strings.');
  }
  return value;
}
