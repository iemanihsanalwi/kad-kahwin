import { jsonResponse, requireAdmin } from '../../_lib/auth';

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  const rawId = context.params.id;
  const idStr = typeof rawId === 'string' ? rawId : '';
  if (!/^\d+$/.test(idStr)) {
    return jsonResponse({ error: 'ID rekod tidak sah.' }, 400);
  }

  const deletedId = Number(idStr);
  if (!Number.isSafeInteger(deletedId) || deletedId <= 0) {
    return jsonResponse({ error: 'ID rekod tidak sah.' }, 400);
  }

  try {
    const deleted = await context.env.DB.prepare(
      'DELETE FROM rsvps WHERE id = ? RETURNING id',
    )
      .bind(deletedId)
      .first<{ id: number }>();

    if (!deleted) {
      return jsonResponse({ error: 'Rekod RSVP tidak ditemui.' }, 404);
    }

    return jsonResponse({ ok: true, deletedId: deleted.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(JSON.stringify({ message: 'rsvp_delete_failed', error: message, deletedId }));
    return jsonResponse({ error: 'Gagal memadam rekod RSVP.' }, 500);
  }
};
