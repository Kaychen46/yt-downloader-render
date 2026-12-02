const SESSION_COOKIE_NAME = 'yt_downloader_session';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_MAX_AGE_SECONDS = Math.floor(SESSION_MAX_AGE_MS / 1000);
const PUBLIC_PATHS = new Set([
  '/login',
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
  '/api/health',
]);

function isPublicPath(pathname) {
  return (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith('/_next/') ||
    pathname === '/favicon.ico'
  );
}

function getSafeNextPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) {
    return '/';
  }
  return value;
}

function shouldUseSecureCookie({ protocol = '', forwardedProto = '' } = {}) {
  return protocol === 'https:' || forwardedProto.split(',')[0].trim() === 'https';
}

function getAuthConfig(env = process.env) {
  const password = String(env.AUTH_PASSWORD ?? '').trim();
  const secret = String(env.AUTH_SECRET ?? '').trim();

  if (env.NODE_ENV === 'production' && (!password || !secret)) {
    throw new Error('AUTH_PASSWORD and AUTH_SECRET are required in production');
  }

  // 方便本機第一次啟動；Render production 一律要求明確設定環境變數。
  return {
    password: password || 'local-dev-password',
    secret: secret || 'local-dev-secret-change-me',
  };
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signPayload(payload, secret) {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload),
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

async function createSessionToken({ secret, now = Date.now() }) {
  const payload = String(Math.floor(now));
  const signature = await signPayload(payload, secret);
  return `${payload}.${signature}`;
}

async function verifySessionToken(
  token,
  { secret, now = Date.now(), maxAgeMs = SESSION_MAX_AGE_MS },
) {
  if (typeof token !== 'string') return false;

  const separator = token.indexOf('.');
  if (separator <= 0 || separator === token.length - 1) return false;

  const payload = token.slice(0, separator);
  const signatureText = token.slice(separator + 1);
  const issuedAt = Number(payload);
  if (!Number.isFinite(issuedAt) || issuedAt <= 0) return false;
  if (issuedAt > now || now - issuedAt > maxAgeMs) return false;

  try {
    const expectedSignature = await signPayload(payload, secret);
    const expectedBytes = base64UrlToBytes(expectedSignature);
    const actualBytes = base64UrlToBytes(signatureText);
    if (expectedBytes.length !== actualBytes.length) return false;

    let equal = true;
    for (let i = 0; i < expectedBytes.length; i += 1) {
      equal = equal && expectedBytes[i] === actualBytes[i];
    }
    return equal;
  } catch {
    return false;
  }
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  getSafeNextPath,
  getAuthConfig,
  isPublicPath,
  shouldUseSecureCookie,
  verifySessionToken,
};

