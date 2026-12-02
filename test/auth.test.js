const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createSessionToken,
  verifySessionToken,
  getAuthConfig,
  isPublicPath,
  getSafeNextPath,
  shouldUseSecureCookie,
} = require('../lib/auth');

test('creates a session token that verifies with the configured secret', async () => {
  const now = 1_700_000_000_000;
  const token = await createSessionToken({
    secret: 'test-secret',
    now,
  });

  assert.equal(
    await verifySessionToken(token, {
      secret: 'test-secret',
      now: now + 60_000,
      maxAgeMs: 60 * 60 * 1000,
    }),
    true,
  );
  assert.equal(
    await verifySessionToken(token, {
      secret: 'wrong-secret',
      now: now + 60_000,
      maxAgeMs: 60 * 60 * 1000,
    }),
    false,
  );
});

test('rejects an expired session token', async () => {
  const now = 1_700_000_000_000;
  const token = await createSessionToken({
    secret: 'test-secret',
    now,
  });

  assert.equal(
    await verifySessionToken(token, {
      secret: 'test-secret',
      now: now + 61_000,
      maxAgeMs: 60_000,
    }),
    false,
  );
});

test('requires password and signing secret in production configuration', () => {
  assert.throws(
    () => getAuthConfig({ NODE_ENV: 'production' }),
    /AUTH_PASSWORD and AUTH_SECRET are required/,
  );

  assert.deepEqual(
    getAuthConfig({
      NODE_ENV: 'production',
      AUTH_PASSWORD: 'correct horse battery staple',
      AUTH_SECRET: 'long-random-secret',
    }),
    {
      password: 'correct horse battery staple',
      secret: 'long-random-secret',
    },
  );
});

test('allows only authentication and static paths without a session', () => {
  assert.equal(isPublicPath('/login'), true);
  assert.equal(isPublicPath('/api/auth/login'), true);
  assert.equal(isPublicPath('/api/auth/logout'), true);
  assert.equal(isPublicPath('/api/health'), true);
  assert.equal(isPublicPath('/_next/static/chunk.js'), true);
  assert.equal(isPublicPath('/api/download'), false);
  assert.equal(isPublicPath('/api/files/job-id'), false);
});

test('accepts only local paths as a post-login redirect', () => {
  assert.equal(getSafeNextPath('/'), '/');
  assert.equal(getSafeNextPath('/?from=login'), '/?from=login');
  assert.equal(getSafeNextPath('https://attacker.example/'), '/');
  assert.equal(getSafeNextPath('//attacker.example/'), '/');
  assert.equal(getSafeNextPath(''), '/');
});

test('marks cookies secure for HTTPS and Render forwarded HTTPS requests only', () => {
  assert.equal(shouldUseSecureCookie({ protocol: 'http:', forwardedProto: '' }), false);
  assert.equal(shouldUseSecureCookie({ protocol: 'https:', forwardedProto: '' }), true);
  assert.equal(shouldUseSecureCookie({ protocol: 'http:', forwardedProto: 'https' }), true);
});

