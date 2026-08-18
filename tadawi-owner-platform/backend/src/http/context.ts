import type { FastifyRequest } from 'fastify';
import { verifyAccessToken, type AccessClaims } from '../auth/crypto.js';

export interface OwnerContext {
  ownerAccountId: string;
  organizationId: string;
  sessionId: string;
}

export function getBearerToken(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7);
}

export function requireOwner(req: FastifyRequest): OwnerContext {
  const token = getBearerToken(req);
  if (!token) throw Object.assign(new Error('Unauthorized'), { code: 'UNAUTHORIZED' });
  const claims = verifyAccessToken(token);
  if (!claims) throw Object.assign(new Error('Session expired'), { code: 'SESSION_EXPIRED' });
  return {
    ownerAccountId: claims.sub,
    organizationId: claims.org,
    sessionId: claims.sessionId,
  };
}

export function apiError(code: string, message: string, retryable = false) {
  return { ok: false as const, code, message, retryable, supportId: cryptoRandomId() };
}

export function apiSuccess<T>(data: T, meta: Record<string, unknown>) {
  return { ok: true as const, data, meta };
}

function cryptoRandomId(): string {
  return `TDW-${Date.now().toString(36).toUpperCase()}`;
}
