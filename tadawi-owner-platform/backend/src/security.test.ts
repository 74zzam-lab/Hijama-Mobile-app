import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyPublisherKey, hashToken, signAccessToken, verifyAccessToken } from './auth/crypto.js';

test('access token roundtrip', () => {
  const token = signAccessToken({ sub: 'owner-1', org: 'ORG-A', type: 'owner', sessionId: 'sess-1' });
  const claims = verifyAccessToken(token);
  assert.equal(claims?.org, 'ORG-A');
});

test('publisher key hash', () => {
  const hash = hashToken('demo-key');
  assert.equal(verifyPublisherKey('demo-key', hash), true);
  assert.equal(verifyPublisherKey('wrong', hash), false);
});

test('cross org token carries org claim', () => {
  const token = signAccessToken({ sub: 'a', org: 'ORG-A', type: 'owner', sessionId: 's' });
  const claims = verifyAccessToken(token);
  assert.notEqual(claims?.org, 'ORG-B');
});
