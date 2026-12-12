const COOKIE_NAME = 'kad_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_SEC = 15 * 60;
const RATE_LIMIT_LOCK_SEC = 15 * 60;
const encoder = new TextEncoder();

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded =
    value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function getSigningKey(env: { ADMIN_PIN?: string; SESSION_SECRET?: string }): Promise<CryptoKey> {
  const secretSource =
    typeof env.SESSION_SECRET === 'string' && env.SESSION_SECRET.length > 0
      ? env.SESSION_SECRET
      : env.ADMIN_PIN ?? '';

  if (typeof env.SESSION_SECRET === 'string' && env.SESSION_SECRET.length > 0) {
    const keyMaterial = await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(`kad-kahwin-hmac:${secretSource}:${env.ADMIN_PIN ?? ''}`),
    );
    return crypto.subtle.importKey(
      'raw',
      keyMaterial,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify'],
    );
  }

  // Fallback when SESSION_SECRET is unset: PBKDF2-HMAC-SHA256 stretching resists offline PIN brute force
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secretSource),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode('kad-kahwin-session-kdf-v1'),
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  );
  return crypto.subtle.importKey(
    'raw',
    derivedBits,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function verifyAdminPin(provided: string, expected: string): Promise<boolean> {
  if (!expected || !provided) return false;
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(providedHash, expectedHash);
}

export async function createSessionCookie(
  request: Request,
  env: { ADMIN_PIN?: string; SESSION_SECRET?: string },
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = JSON.stringify({ exp, n: crypto.randomUUID() });
  const payloadB64 = toBase64Url(encoder.encode(payload));
  const key = await getSigningKey(env);
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuffer));
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=${payloadB64}.${sigB64}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${SESSION_TTL_SECONDS}${secureFlag}`;
}

export function clearSessionCookie(request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0${secureFlag}`;
}

function readCookieValue(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return part.slice(eqIdx + 1).trim();
    }
  }
  return null;
}

export async function verifyAdminCookie(
  request: Request,
  env: { ADMIN_PIN?: string; SESSION_SECRET?: string },
): Promise<boolean> {
  if (!env.ADMIN_PIN) return false;
  const token = readCookieValue(request, COOKIE_NAME);
  if (!token) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx >= token.length - 1) return false;

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return false;

  const key = await getSigningKey(env);
  const validSig = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    encoder.encode(payloadB64),
  );
  if (!validSig) return false;

  try {
    const decoded = JSON.parse(new TextDecoder().decode(payloadBytes)) as { exp?: unknown };
    return typeof decoded.exp === 'number' && decoded.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function requireAdmin(request: Request, env: Env): Promise<Response | null> {
  if (!env.ADMIN_PIN) {
    return jsonResponse({ error: 'Konfigurasi PIN admin tidak lengkap pada pelayan.' }, 500);
  }
  const ok = await verifyAdminCookie(request, env);
  if (!ok) {
    return jsonResponse({ error: 'Sesi admin diperlukan. Sila log masuk semula.' }, 401);
  }
  return null;
}

async function getClientIpHash(request: Request, saltSeed: string): Promise<string> {
  const rawIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`kad-kahwin-ip:${saltSeed}:${rawIp}`),
  );
  return toBase64Url(new Uint8Array(digest));
}

interface LoginAttemptRow {
  attempts: number;
  window_start: number;
  locked_until: number;
}

export async function checkLoginLockout(
  request: Request,
  env: Env,
): Promise<{ locked: boolean; retryAfterSec: number; ipHash: string }> {
  const saltSeed = (env as Env & { SESSION_SECRET?: string }).SESSION_SECRET || env.ADMIN_PIN || 'salt';
  const ipHash = await getClientIpHash(request, saltSeed);
  const now = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(
    'SELECT attempts, window_start, locked_until FROM admin_login_attempts WHERE ip_hash = ?',
  )
    .bind(ipHash)
    .first<LoginAttemptRow>();

  if (row && row.locked_until > now) {
    return { locked: true, retryAfterSec: row.locked_until - now, ipHash };
  }

  return { locked: false, retryAfterSec: 0, ipHash };
}

export async function recordFailedLoginAttempt(env: Env, ipHash: string): Promise<number | null> {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    'SELECT attempts, window_start, locked_until FROM admin_login_attempts WHERE ip_hash = ?',
  )
    .bind(ipHash)
    .first<LoginAttemptRow>();

  const windowExpired = !row || now - row.window_start > RATE_LIMIT_WINDOW_SEC || row.locked_until > 0 && row.locked_until <= now;
  const nextAttempts = windowExpired ? 1 : row.attempts + 1;
  const nextWindowStart = windowExpired ? now : row.window_start;
  const nextLockedUntil = nextAttempts >= RATE_LIMIT_MAX_ATTEMPTS ? now + RATE_LIMIT_LOCK_SEC : 0;

  await env.DB.prepare(
    `INSERT INTO admin_login_attempts (ip_hash, attempts, window_start, locked_until)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(ip_hash) DO UPDATE SET
       attempts = excluded.attempts,
       window_start = excluded.window_start,
       locked_until = excluded.locked_until`,
  )
    .bind(ipHash, nextAttempts, nextWindowStart, nextLockedUntil)
    .run();

  return nextLockedUntil > now ? RATE_LIMIT_LOCK_SEC : null;
}

export async function clearLoginAttempts(env: Env, ipHash: string): Promise<void> {
  await env.DB.prepare('DELETE FROM admin_login_attempts WHERE ip_hash = ?').bind(ipHash).run();
}
