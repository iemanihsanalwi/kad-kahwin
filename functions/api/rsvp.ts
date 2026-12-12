import { jsonResponse } from './_lib/auth';
import { readBoundedJson, validateRsvpPayload } from './_lib/validation';

interface DbRsvpRow {
  id: number;
  name: string;
  phone: string;
  attendance: 'Hadir' | 'Tidak Hadir';
  pax: number;
  ucapan: string;
  created_at: string;
  updated_at: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const bodyResult = await readBoundedJson(context.request);
  if (!bodyResult.ok) {
    return jsonResponse({ error: bodyResult.error }, bodyResult.status);
  }

  const validation = validateRsvpPayload(bodyResult.data);
  if (!validation.ok) {
    return jsonResponse({ error: validation.error }, 400);
  }
  if (validation.honeypot) {
    return jsonResponse({ ok: true, updated: false }, 200);
  }

  const { name, phone, phoneNormalized, attendance, pax, ucapan } = validation.data;

  try {
    const selectExisting = context.env.DB.prepare(
      'SELECT id FROM rsvps WHERE phone_normalized = ?',
    ).bind(phoneNormalized);

    const upsertStmt = context.env.DB.prepare(
      `INSERT INTO rsvps (name, phone, phone_normalized, attendance, pax, ucapan)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(phone_normalized) DO UPDATE SET
         name = excluded.name,
         phone = excluded.phone,
         attendance = excluded.attendance,
         pax = excluded.pax,
         ucapan = excluded.ucapan,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       RETURNING id, name, phone, attendance, pax, ucapan, created_at, updated_at`,
    ).bind(name, phone, phoneNormalized, attendance, pax, ucapan);

    const [existingRes, upsertRes] = await context.env.DB.batch([selectExisting, upsertStmt]);
    const updated = (existingRes.results?.length ?? 0) > 0;
    const saved = (upsertRes.results?.[0] ?? null) as DbRsvpRow | null;

    return jsonResponse(
      {
        ok: true,
        updated,
        record: saved,
      },
      updated ? 200 : 201,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(JSON.stringify({ message: 'rsvp_save_failed', error: message }));
    return jsonResponse(
      { error: 'Maaf, rekod RSVP tidak dapat disimpan buat masa ini. Sila cuba sebentar lagi.' },
      500,
    );
  }
};
