import type { FastifyInstance } from 'fastify';
import {
  generateRefreshToken,
  hashToken,
  refreshExpiresAt,
  signAccessToken,
  verifyPassword,
} from '../auth/crypto.js';
import { query } from '../db/pool.js';
import { apiError, apiSuccess, requireOwner } from '../http/context.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/api/v1/auth/login', async (req, reply) => {
    const body = req.body as { username?: string; email?: string; password?: string };
    const loginId = (body.username || body.email || '').trim().toLowerCase();
    const password = body.password || '';
    if (!loginId || !password) {
      return reply.status(400).send(apiError('INVALID_CREDENTIALS', 'اسم المستخدم وكلمة المرور مطلوبان'));
    }

    const res = await query<{
      id: string;
      organization_id: string;
      password_hash: string;
      status: string;
      username: string;
    }>(
      `SELECT id, organization_id, password_hash, status, username FROM owner_accounts
       WHERE LOWER(username) = $1 OR LOWER(email) = $1 LIMIT 1`,
      [loginId],
    );
    const account = res.rows[0];
    if (!account || account.status !== 'active') {
      return reply.status(401).send(apiError('INVALID_CREDENTIALS', 'بيانات الدخول غير صحيحة'));
    }
    const valid = await verifyPassword(account.password_hash, password);
    if (!valid) {
      return reply.status(401).send(apiError('INVALID_CREDENTIALS', 'بيانات الدخول غير صحيحة'));
    }

    const refreshToken = generateRefreshToken();
    const sessionRes = await query<{ id: string }>(
      `INSERT INTO owner_sessions (owner_account_id, organization_id, refresh_token_hash, device_label, expires_at)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        account.id,
        account.organization_id,
        hashToken(refreshToken),
        (req.headers['x-device-label'] as string) || 'mobile',
        refreshExpiresAt(),
      ],
    );
    const sessionId = sessionRes.rows[0].id;

    await query('UPDATE owner_accounts SET last_login_at = NOW() WHERE id = $1', [account.id]);
    await query(
      `INSERT INTO audit_log (organization_id, owner_account_id, event_type, detail, ip_address)
       VALUES ($1, $2, 'owner_login', $3, $4)`,
      [account.organization_id, account.id, JSON.stringify({ username: account.username }), req.ip],
    );

    const accessToken = signAccessToken({
      sub: account.id,
      org: account.organization_id,
      type: 'owner',
      sessionId,
    });

    return apiSuccess(
      {
        accessToken,
        refreshToken,
        expiresIn: 900,
        owner: { id: account.id, username: account.username },
        organizationId: account.organization_id,
      },
      { schemaVersion: 1, organizationId: account.organization_id },
    );
  });

  app.post('/api/v1/auth/refresh', async (req, reply) => {
    const body = req.body as { refreshToken?: string };
    const refreshToken = body.refreshToken || '';
    if (!refreshToken) {
      return reply.status(400).send(apiError('INVALID_TOKEN', 'Refresh token مطلوب'));
    }
    const hash = hashToken(refreshToken);
    const res = await query<{
      id: string;
      owner_account_id: string;
      organization_id: string;
      expires_at: Date;
      revoked_at: Date | null;
    }>(
      `SELECT id, owner_account_id, organization_id, expires_at, revoked_at FROM owner_sessions
       WHERE refresh_token_hash = $1 LIMIT 1`,
      [hash],
    );
    const session = res.rows[0];
    if (!session || session.revoked_at || session.expires_at < new Date()) {
      return reply.status(401).send(apiError('SESSION_EXPIRED', 'انتهت الجلسة — سجّل الدخول مجدداً'));
    }

    const newRefresh = generateRefreshToken();
    await query(
      `UPDATE owner_sessions SET refresh_token_hash = $1, expires_at = $2 WHERE id = $3`,
      [hashToken(newRefresh), refreshExpiresAt(), session.id],
    );

    const accessToken = signAccessToken({
      sub: session.owner_account_id,
      org: session.organization_id,
      type: 'owner',
      sessionId: session.id,
    });

    return apiSuccess(
      { accessToken, refreshToken: newRefresh, expiresIn: 900 },
      { schemaVersion: 1, organizationId: session.organization_id },
    );
  });

  app.post('/api/v1/auth/logout', async (req, reply) => {
    try {
      const ctx = requireOwner(req);
      await query('UPDATE owner_sessions SET revoked_at = NOW() WHERE id = $1', [ctx.sessionId]);
      await query(
        `INSERT INTO audit_log (organization_id, owner_account_id, event_type) VALUES ($1, $2, 'owner_logout')`,
        [ctx.organizationId, ctx.ownerAccountId],
      );
      return apiSuccess({ loggedOut: true }, { schemaVersion: 1, organizationId: ctx.organizationId });
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      return reply.status(401).send(apiError(err.code || 'UNAUTHORIZED', err.message || 'Unauthorized'));
    }
  });
}
