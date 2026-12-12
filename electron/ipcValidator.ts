import { isDeepStrictEqual } from 'node:util';

export function isNonEmptyString(val: unknown, maxLen = 512): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.length <= maxLen;
}

export function isOptionalString(val: unknown, maxLen = 2048): val is string | undefined {
  return val === undefined || (typeof val === 'string' && val.length <= maxLen);
}

export function validatePtyCreatePayload(payload: unknown): {
  valid: boolean;
  error?: string;
} {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Invalid pty:create payload' };
  }
  const p = payload as Record<string, unknown>;
  if (!isNonEmptyString(p.id, 128) || !isNonEmptyString(p.profileId, 128)) {
    return { valid: false, error: 'Missing or invalid session/profile ID' };
  }
  if (!isOptionalString(p.cwd, 1024)) {
    return { valid: false, error: 'Invalid cwd path' };
  }
  return { valid: true };
}

export function validatePtyWritePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const p = payload as Record<string, unknown>;
  return isNonEmptyString(p.id, 128) && typeof p.data === 'string' && p.data.length <= 65536;
}

export function validatePtyResizePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const p = payload as Record<string, unknown>;
  return (
    isNonEmptyString(p.id, 128) &&
    typeof p.cols === 'number' &&
    typeof p.rows === 'number' &&
    p.cols >= 10 &&
    p.cols <= 500 &&
    p.rows >= 5 &&
    p.rows <= 200
  );
}

export function isAllowedNavigationUrl(targetUrl: string, devServerUrl?: string): boolean {
  if (devServerUrl && targetUrl.startsWith(devServerUrl)) {
    return true;
  }
  return targetUrl.startsWith('file://');
}

export { isDeepStrictEqual };
