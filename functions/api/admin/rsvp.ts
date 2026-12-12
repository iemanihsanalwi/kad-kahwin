import { jsonResponse, requireAdmin } from '../_lib/auth';

interface SummaryRow {
  totalRecords: number;
  hadirCount: number;
  tidakHadirCount: number;
  totalPax: number;
}

interface RecordRow {
  id: number;
  name: string;
  phone: string;
  attendance: 'Hadir' | 'Tidak Hadir';
  pax: number;
  ucapan: string;
  created_at: string;
  updated_at: string;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  const url = new URL(context.request.url);
  const attendanceParam = url.searchParams.get('attendance');
  const attendanceFilter =
    attendanceParam === 'Hadir' || attendanceParam === 'Tidak Hadir' ? attendanceParam : null;
  const searchRaw = (url.searchParams.get('q') ?? '').trim().slice(0, 100);

  const clauses: string[] = [];
  const bindings: string[] = [];

  if (attendanceFilter) {
    clauses.push('attendance = ?');
    bindings.push(attendanceFilter);
  }

  if (searchRaw.length > 0) {
    const escaped = `%${escapeLikePattern(searchRaw)}%`;
    clauses.push("(name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR phone_normalized LIKE ? ESCAPE '\\')");
    bindings.push(escaped, escaped, escaped);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const maxRecords = 500;
  const listSql = `SELECT id, name, phone, attendance, pax, ucapan, created_at, updated_at
    FROM rsvps
    ${whereSql}
    ORDER BY updated_at DESC, id DESC
    LIMIT ${maxRecords + 1}`;

  try {
    const summaryStmt = context.env.DB.prepare(
      `SELECT
        COUNT(*) AS totalRecords,
        COALESCE(SUM(CASE WHEN attendance = 'Hadir' THEN 1 ELSE 0 END), 0) AS hadirCount,
        COALESCE(SUM(CASE WHEN attendance = 'Tidak Hadir' THEN 1 ELSE 0 END), 0) AS tidakHadirCount,
        COALESCE(SUM(CASE WHEN attendance = 'Hadir' THEN pax ELSE 0 END), 0) AS totalPax
      FROM rsvps`,
    );

    const listStmt =
      bindings.length > 0
        ? context.env.DB.prepare(listSql).bind(...bindings)
        : context.env.DB.prepare(listSql);

    const [summaryRes, listRes] = await context.env.DB.batch([summaryStmt, listStmt]);
    const summaryRow = (summaryRes.results?.[0] as SummaryRow | undefined) ?? {
      totalRecords: 0,
      hadirCount: 0,
      tidakHadirCount: 0,
      totalPax: 0,
    };

    const allFetched = (listRes.results ?? []) as RecordRow[];
    const truncated = allFetched.length > maxRecords;
    const records = truncated ? allFetched.slice(0, maxRecords) : allFetched;

    return jsonResponse({
      summary: {
        totalRecords: Number(summaryRow.totalRecords ?? 0),
        hadirCount: Number(summaryRow.hadirCount ?? 0),
        tidakHadirCount: Number(summaryRow.tidakHadirCount ?? 0),
        totalPax: Number(summaryRow.totalPax ?? 0),
      },
      records,
      truncated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(JSON.stringify({ message: 'rsvp_list_failed', error: message }));
    return jsonResponse({ error: 'Gagal memuatkan senarai RSVP dari pangkalan data.' }, 500);
  }
};
