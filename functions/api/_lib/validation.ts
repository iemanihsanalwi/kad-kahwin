export const MAX_BODY_BYTES = 4096;

export type BoundedJsonResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export async function readBoundedJson(
  request: Request,
  maxBytes = MAX_BODY_BYTES,
): Promise<BoundedJsonResult> {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: 'Saiz data yang dihantar terlalu besar.' };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: 'Sila hantar data dalam format JSON.' };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => {});
      return { ok: false, status: 413, error: 'Saiz data yang dihantar terlalu besar.' };
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(merged));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'Format data tidak sah.' };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'Format JSON tidak sah.' };
  }
}

export function normalizePhone(raw: string): string | null {
  const compact = raw.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(compact)) return null;
  let digits = compact.startsWith('+') ? compact.slice(1) : compact;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = `60${digits.slice(1)}`;
  }
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }
  return digits;
}

export interface ValidatedRsvpData {
  name: string;
  phone: string;
  phoneNormalized: string;
  attendance: 'Hadir' | 'Tidak Hadir';
  pax: number;
  ucapan: string;
}

export type RsvpValidationResult =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; data: ValidatedRsvpData }
  | { ok: false; error: string };

export function validateRsvpPayload(body: Record<string, unknown>): RsvpValidationResult {
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return { ok: true, honeypot: true };
  }

  const rawName = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (rawName.length < 2 || rawName.length > 100) {
    return { ok: false, error: 'Sila masukkan nama penuh antara 2 hingga 100 aksara.' };
  }

  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (rawPhone.length === 0 || rawPhone.length > 30) {
    return { ok: false, error: 'Sila masukkan nombor telefon yang sah.' };
  }
  const phoneNormalized = normalizePhone(rawPhone);
  if (!phoneNormalized) {
    return { ok: false, error: 'Nombor telefon mestilah mempunyai 8 hingga 15 digit yang sah.' };
  }

  const attendance = body.attendance;
  if (attendance !== 'Hadir' && attendance !== 'Tidak Hadir') {
    return { ok: false, error: 'Sila pilih status kehadiran.' };
  }

  let pax = 0;
  if (attendance === 'Hadir') {
    const rawPax = typeof body.pax === 'number' ? body.pax : Number(body.pax);
    if (!Number.isInteger(rawPax) || rawPax < 1 || rawPax > 5) {
      return { ok: false, error: 'Bilangan tetamu mestilah antara 1 hingga 5 orang.' };
    }
    pax = rawPax;
  }

  const rawUcapan = typeof body.ucapan === 'string' ? body.ucapan.trim() : '';
  if (rawUcapan.length > 400) {
    return { ok: false, error: 'Ucapan ringkas tidak boleh melebihi 400 aksara.' };
  }

  return {
    ok: true,
    honeypot: false,
    data: {
      name: rawName,
      phone: rawPhone,
      phoneNormalized,
      attendance,
      pax,
      ucapan: rawUcapan,
    },
  };
}
