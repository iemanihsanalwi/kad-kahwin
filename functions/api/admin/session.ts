import {
  checkLoginLockout,
  clearLoginAttempts,
  clearSessionCookie,
  createSessionCookie,
  jsonResponse,
  recordFailedLoginAttempt,
  verifyAdminCookie,
  verifyAdminPin,
} from '../_lib/auth';
import { readBoundedJson } from '../_lib/validation';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authenticated = await verifyAdminCookie(context.request, context.env);
  return jsonResponse({ authenticated }, 200);
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  if (!context.env.ADMIN_PIN) {
    return jsonResponse({ error: 'Konfigurasi PIN admin tidak lengkap pada pelayan.' }, 500);
  }

  const lockout = await checkLoginLockout(context.request, context.env);
  if (lockout.locked) {
    return jsonResponse(
      { error: 'Terlalu banyak percubaan PIN tidak sah. Sila cuba lagi selepas 15 minit.' },
      429,
      { 'Retry-After': String(lockout.retryAfterSec) },
    );
  }

  const bodyResult = await readBoundedJson(context.request);
  if (!bodyResult.ok) {
    return jsonResponse({ error: bodyResult.error }, bodyResult.status);
  }

  const pin = typeof bodyResult.data.pin === 'string' ? bodyResult.data.pin.trim() : '';
  const valid = await verifyAdminPin(pin, context.env.ADMIN_PIN);
  if (!valid) {
    const lockedFor = await recordFailedLoginAttempt(context.env, lockout.ipHash);
    if (lockedFor !== null) {
      return jsonResponse(
        { error: 'Terlalu banyak percubaan PIN tidak sah. Sila cuba lagi selepas 15 minit.' },
        429,
        { 'Retry-After': String(lockedFor) },
      );
    }
    return jsonResponse({ error: 'Kod PIN tidak sah. Sila cuba lagi.' }, 401);
  }

  await clearLoginAttempts(context.env, lockout.ipHash);
  const cookie = await createSessionCookie(context.request, context.env);
  return jsonResponse({ authenticated: true }, 200, { 'Set-Cookie': cookie });
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const expiredCookie = clearSessionCookie(context.request);
  return jsonResponse({ authenticated: false }, 200, { 'Set-Cookie': expiredCookie });
};
