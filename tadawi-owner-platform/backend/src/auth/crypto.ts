import argon2 from 'argon2';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export interface AccessClaims {
  sub: string;
  org: string;
  type: 'owner';
  sessionId: string;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(claims: AccessClaims): string {
  return jwt.sign(claims, config.jwtSecret, { expiresIn: config.jwtAccessTtl });
}

export function verifyAccessToken(token: string): AccessClaims | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AccessClaims;
    if (decoded.type !== 'owner') return null;
    return decoded;
  } catch {
    return null;
  }
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function refreshExpiresAt(): Date {
  const d = new Date();
  d.setDate(d.getDate() + config.jwtRefreshTtlDays);
  return d;
}

export function verifyPublisherKey(key: string, keyHash: string): boolean {
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  return hash === keyHash;
}
