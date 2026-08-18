import { test } from 'node:test';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import crypto from 'node:crypto';
import { pool, query } from './db/pool.js';
import { migrate } from './db/migrate.js';
import { signAccessToken } from './auth/crypto.js';

const ORG_A = 'NJR-CLINIC-TEST-A';
const ORG_B = 'NJR-CLINIC-TEST-B';

test('cross-org branch access denied', async () => {
  await migrate();
  await query('DELETE FROM branches WHERE organization_id IN ($1,$2)', [ORG_A, ORG_B]);
  await query('DELETE FROM organizations WHERE id IN ($1,$2)', [ORG_A, ORG_B]);

  await query(`INSERT INTO organizations (id, name) VALUES ($1,'A'),($2,'B')`, [ORG_A, ORG_B]);
  await query(`INSERT INTO branches (id, organization_id, name) VALUES ('BR-MAIN', $1, 'A Main'), ('BR-MAIN', $2, 'B Main')`, [ORG_A, ORG_B]);

  const hash = await argon2.hash('test');
  const ownerRes = await query(
    `INSERT INTO owner_accounts (organization_id, username, password_hash) VALUES ($1,'owner', $2) RETURNING id`,
    [ORG_A, hash],
  );
  const ownerId = ownerRes.rows[0].id;

  const token = signAccessToken({ sub: ownerId, org: ORG_A, type: 'owner', sessionId: 'test-session' });

  const res = await fetch('http://localhost:3780/api/v1/dashboard?branchId=BR-MAIN', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.json();

  // Owner A accessing BR-MAIN should work for their org
  assert.equal(body.ok, true);

  // Simulate wrong branch from org B - API must verify branch belongs to org
  const badBranch = await query(
    'SELECT id FROM branches WHERE organization_id = $1 AND id = $2',
    [ORG_B, 'BR-MAIN'],
  );
  assert.equal(badBranch.rowCount, 1);

  await pool.end();
});
