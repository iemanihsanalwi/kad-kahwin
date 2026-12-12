import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  PhoneCall,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type { AdminRsvpResponse, RsvpAttendance, RsvpRecord, RsvpSummary } from '../types/rsvp';

interface AdminRsvpPanelProps {
  coupleSlug: string;
  onUnauthorized: () => void;
}

type FilterOption = 'Semua' | RsvpAttendance;

const EMPTY_SUMMARY: RsvpSummary = {
  totalRecords: 0,
  hadirCount: 0,
  tidakHadirCount: 0,
  totalPax: 0,
};

function formatMalaysiaDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ms-MY', {
      timeZone: 'Asia/Kuala_Lumpur',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function csvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminRsvpPanel({ coupleSlug, onUnauthorized }: AdminRsvpPanelProps) {
  const [filter, setFilter] = useState<FilterOption>('Semua');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [summary, setSummary] = useState<RsvpSummary>(EMPTY_SUMMARY);
  const [records, setRecords] = useState<RsvpRecord[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const onUnauthorizedRef = useRef(onUnauthorized);
  onUnauthorizedRef.current = onUnauthorized;
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const confirmBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const deleteTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchRsvps = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filter !== 'Semua') params.set('attendance', filter);
      if (searchQuery) params.set('q', searchQuery);
      const qs = params.toString();
      const url = qs ? `/api/admin/rsvp?${qs}` : '/api/admin/rsvp';

      const res = await fetch(url, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (reqId !== requestSeqRef.current) return;

      if (res.status === 401) {
        onUnauthorizedRef.current();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Partial<AdminRsvpResponse> & {
        error?: string;
      };
      if (reqId !== requestSeqRef.current) return;

      if (!res.ok) {
        setError(data.error || 'Gagal memuatkan rekod RSVP.');
        return;
      }
      setSummary(data.summary ?? EMPTY_SUMMARY);
      setRecords(Array.isArray(data.records) ? data.records : []);
      setTruncated(Boolean(data.truncated));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (reqId === requestSeqRef.current) {
        setError('Gagal menghubungi pelayan untuk memuatkan senarai RSVP.');
      }
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [filter, searchQuery]);

  useEffect(() => {
    void fetchRsvps();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchRsvps]);

  const startDeleteConfirm = (id: number, keyPrefix: string) => {
    setConfirmDeleteId(id);
    window.requestAnimationFrame(() => {
      confirmBtnRefs.current[`${keyPrefix}-${id}`]?.focus();
    });
  };

  const cancelDeleteConfirm = (id: number, keyPrefix: string) => {
    setConfirmDeleteId(null);
    window.requestAnimationFrame(() => {
      deleteTriggerRefs.current[`${keyPrefix}-${id}`]?.focus();
    });
  };

  const handleDeleteRecord = async (record: RsvpRecord) => {
    if (deletingId !== null) return;
    setDeletingId(record.id);
    setError(null);
    setStatusNote(null);

    try {
      const res = await fetch(`/api/admin/rsvp/${record.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        onUnauthorizedRef.current();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal memadam rekod RSVP.');
        return;
      }
      setConfirmDeleteId(null);
      setStatusNote(`Rekod "${record.name}" telah dipadam.`);
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      await fetchRsvps();
    } catch {
      setError('Gagal menghubungi pelayan semasa memadam rekod.');
    } finally {
      setDeletingId(null);
    }
  };

  const isFiltered = filter !== 'Semua' || searchQuery.length > 0;

  const handleExportCsv = () => {
    const header = ['Nama', 'No Telefon', 'Kehadiran', 'Bilangan Tetamu', 'Ucapan', 'Dikemas Kini'];
    const rows = records.map((r) => [
      csvCell(r.name),
      csvCell(r.phone),
      csvCell(r.attendance),
      csvCell(r.pax),
      csvCell(r.ucapan),
      csvCell(formatMalaysiaDate(r.updated_at)),
    ]);
    const csvContent = `\uFEFF${[header.map(csvCell).join(','), ...rows.map((row) => row.join(','))].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const filterSuffix =
      filter === 'Semua'
        ? searchQuery
          ? '-carian'
          : ''
        : `-${filter.toLowerCase().replace(/\s+/g, '-')}`;
    link.download = `rsvp-${coupleSlug}${filterSuffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusNote(
      isFiltered
        ? `Berjaya muat turun ${records.length} rekod bertapis dalam fail CSV.`
        : truncated
          ? `Berjaya muat turun ${records.length} rekod terkini (had paparan 500) dalam fail CSV.`
          : `Berjaya muat turun ${records.length} rekod dalam fail CSV.`,
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-5">
      {/* KPI Summary Grid */}
      <section aria-label="Ringkasan RSVP" className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="frosted-chrome rounded-xl border border-ui-border p-3.5">
          <div className="font-sans text-micro font-semibold text-muted">Jumlah Rekod</div>
          <div className="mt-1 font-serif-card text-display font-bold text-charcoal">
            {summary.totalRecords}
          </div>
        </div>
        <div className="frosted-chrome rounded-xl border border-ui-border p-3.5">
          <div className="font-sans text-micro font-semibold text-olive">Hadir</div>
          <div className="mt-1 font-serif-card text-display font-bold text-olive">
            {summary.hadirCount}
          </div>
        </div>
        <div className="frosted-chrome rounded-xl border border-ui-border p-3.5">
          <div className="font-sans text-micro font-semibold text-plum">Tidak Hadir</div>
          <div className="mt-1 font-serif-card text-display font-bold text-plum">
            {summary.tidakHadirCount}
          </div>
        </div>
        <div className="rounded-xl bg-plum p-3.5 text-white shadow-[0_8px_20px_rgba(109,29,70,0.22)]">
          <div className="flex items-center gap-1.5 font-sans text-micro font-semibold text-white/90">
            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Jumlah Tetamu</span>
          </div>
          <div className="mt-1 font-serif-card text-display font-bold">
            {summary.totalPax} orang
          </div>
        </div>
      </section>

      {/* Filter, Search & Actions Toolbar */}
      <section
        aria-label="Penapis dan tindakan senarai RSVP"
        className="frosted-chrome rounded-xl border border-ui-border p-3.5 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div role="group" aria-label="Tapis kehadiran" className="flex flex-wrap gap-2">
            {(['Semua', 'Hadir', 'Tidak Hadir'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
                className={`focus-ring min-h-[44px] rounded-lg border px-3.5 font-sans text-micro font-semibold transition cursor-pointer ${
                  filter === option
                    ? 'border-plum bg-plum text-white'
                    : 'border-ui-border bg-white text-charcoal hover:border-plum hover:text-plum'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchRsvps()}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ui-border bg-white px-3.5 font-sans text-micro font-semibold text-charcoal transition hover:border-plum hover:text-plum disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Semula</span>
            </button>

            <button
              type="button"
              disabled={loading || records.length === 0}
              onClick={handleExportCsv}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-olive px-3.5 font-sans text-micro font-semibold text-white transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isFiltered ? 'Eksport CSV (Bertapis)' : 'Eksport CSV'}</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <label htmlFor="rsvp-search-input" className="sr-only">
            Cari nama atau nombor telefon tetamu
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            id="rsvp-search-input"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama atau nombor telefon..."
            className="focus-ring min-h-[44px] w-full rounded-lg border border-ui-border bg-white pl-9 pr-3 py-2 font-sans text-caption text-charcoal placeholder:text-placeholder focus:border-plum"
          />
        </div>
      </section>

      {truncated && (
        <div
          role="note"
          className="frosted-chrome rounded-xl border border-olive/50 px-4 py-3 font-sans text-micro font-medium text-charcoal"
        >
          Menunjukkan 500 rekod terkini sahaja. Gunakan penapis atau carian untuk melihat rekod tertentu.
        </div>
      )}

      {/* Live Status & Error Regions */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={
          statusNote
            ? 'frosted-chrome rounded-xl border border-ui-border px-4 py-3 font-sans text-caption text-charcoal'
            : 'sr-only'
        }
      >
        {statusNote ?? ''}
      </div>

      {error && (
        <div
          role="alert"
          className="frosted-chrome rounded-xl border border-plum p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <span className="font-sans text-caption font-semibold text-plum">{error}</span>
          <button
            type="button"
            onClick={() => void fetchRsvps()}
            className="focus-ring min-h-[44px] rounded-lg bg-plum px-4 font-sans text-micro font-semibold text-white cursor-pointer"
          >
            Cuba Semula
          </button>
        </div>
      )}

      {/* Records List */}
      <section aria-label="Senarai rekod RSVP" className="frosted-chrome rounded-xl border border-ui-border overflow-hidden">
        {loading && records.length === 0 ? (
          <div className="p-8 text-center font-sans text-caption text-muted">
            Memuatkan senarai RSVP...
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <div className="font-serif-card text-title font-bold text-charcoal">
              {searchQuery || filter !== 'Semua'
                ? 'Tiada rekod sepadan dengan tapisan anda.'
                : 'Belum ada rekod RSVP diterima.'}
            </div>
            <p className="m-0 font-body-card text-caption text-muted">
              {searchQuery || filter !== 'Semua'
                ? 'Cuba tukar kata carian atau pilih penapis Semua.'
                : 'Rekod tetamu akan dipaparkan di sini sebaik sahaja tetamu menghantar RSVP.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (<768px) */}
            <div className="md:hidden divide-y divide-studio-border">
              {records.map((rec) => {
                const isConfirming = confirmDeleteId === rec.id;
                const isDeleting = deletingId === rec.id;
                return (
                  <article key={rec.id} className="p-4 space-y-2.5 bg-white/80">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="m-0 font-serif-card text-subhead font-bold text-charcoal break-words">
                          {rec.name}
                        </h3>
                        <a
                          href={`tel:${rec.phone.replace(/\s+/g, '')}`}
                          className="focus-ring mt-0.5 inline-flex min-h-[44px] items-center gap-1.5 font-sans text-caption font-medium text-plum hover:underline"
                        >
                          <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{rec.phone}</span>
                        </a>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 font-sans text-micro font-semibold ${
                          rec.attendance === 'Hadir'
                            ? 'bg-olive text-white'
                            : 'bg-plum/10 text-plum'
                        }`}
                      >
                        {rec.attendance} · {rec.attendance === 'Hadir' ? `${rec.pax} pax` : '0 pax'}
                      </span>
                    </div>

                    {rec.ucapan && (
                      <p className="m-0 rounded-lg bg-card-bg px-3 py-2 font-body-card text-caption text-charcoal break-words">
                        {rec.ucapan}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="font-sans text-micro text-muted">
                        {formatMalaysiaDate(rec.updated_at)}
                      </span>
                      <div className="flex items-center gap-2">
                        {isConfirming ? (
                          <>
                            <button
                              ref={(el) => {
                                confirmBtnRefs.current[`mob-${rec.id}`] = el;
                              }}
                              type="button"
                              disabled={isDeleting}
                              aria-label={`Sahkan pemadaman ${rec.name}`}
                              onClick={() => void handleDeleteRecord(rec)}
                              className="focus-ring min-h-[44px] rounded-lg bg-plum px-3 font-sans text-micro font-semibold text-white disabled:opacity-50 cursor-pointer"
                            >
                              {isDeleting ? 'Memadam...' : 'Sahkan'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              aria-label={`Batal memadam ${rec.name}`}
                              onClick={() => cancelDeleteConfirm(rec.id, 'mob')}
                              className="focus-ring min-h-[44px] rounded-lg border border-ui-border bg-white px-3 font-sans text-micro font-semibold text-charcoal cursor-pointer"
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <button
                            ref={(el) => {
                              deleteTriggerRefs.current[`mob-${rec.id}`] = el;
                            }}
                            type="button"
                            onClick={() => startDeleteConfirm(rec.id, 'mob')}
                            aria-label={`Padam rekod ${rec.name}`}
                            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ui-border bg-white px-3 font-sans text-micro font-medium text-charcoal hover:border-plum hover:text-plum cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Padam</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table (>=768px) */}
            <div className="hidden md:block overflow-x-auto bg-white/85">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-ui-border bg-card-bg font-sans text-micro font-semibold text-charcoal">
                    <th scope="col" className="px-4 py-3">Nama Tetamu</th>
                    <th scope="col" className="px-4 py-3">No. Telefon</th>
                    <th scope="col" className="px-4 py-3">Kehadiran</th>
                    <th scope="col" className="px-4 py-3">Pax</th>
                    <th scope="col" className="px-4 py-3">Ucapan</th>
                    <th scope="col" className="px-4 py-3">Dikemas Kini</th>
                    <th scope="col" className="px-4 py-3 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-studio-border font-sans text-caption text-charcoal">
                  {records.map((rec) => {
                    const isConfirming = confirmDeleteId === rec.id;
                    const isDeleting = deletingId === rec.id;
                    return (
                      <tr key={rec.id} className="hover:bg-card-bg/60">
                        <td className="px-4 py-3 font-semibold break-words max-w-[200px]">{rec.name}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <a
                            href={`tel:${rec.phone.replace(/\s+/g, '')}`}
                            className="focus-ring inline-flex min-h-[44px] items-center text-plum hover:underline"
                          >
                            {rec.phone}
                          </a>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-micro font-semibold ${
                              rec.attendance === 'Hadir'
                                ? 'bg-olive text-white'
                                : 'bg-plum/10 text-plum'
                            }`}
                          >
                            {rec.attendance}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {rec.attendance === 'Hadir' ? `${rec.pax} orang` : '—'}
                        </td>
                        <td className="px-4 py-3 max-w-xs font-body-card text-muted break-words">
                          {rec.ucapan || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-micro text-muted">
                          {formatMalaysiaDate(rec.updated_at)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                ref={(el) => {
                                  confirmBtnRefs.current[`desk-${rec.id}`] = el;
                                }}
                                type="button"
                                disabled={isDeleting}
                                aria-label={`Sahkan pemadaman ${rec.name}`}
                                onClick={() => void handleDeleteRecord(rec)}
                                className="focus-ring min-h-[44px] rounded-lg bg-plum px-3 text-micro font-semibold text-white disabled:opacity-50 cursor-pointer"
                              >
                                {isDeleting ? 'Memadam...' : 'Sahkan'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                aria-label={`Batal memadam ${rec.name}`}
                                onClick={() => cancelDeleteConfirm(rec.id, 'desk')}
                                className="focus-ring min-h-[44px] rounded-lg border border-ui-border bg-white px-3 text-micro font-semibold text-charcoal cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              ref={(el) => {
                                deleteTriggerRefs.current[`desk-${rec.id}`] = el;
                              }}
                              type="button"
                              onClick={() => startDeleteConfirm(rec.id, 'desk')}
                              aria-label={`Padam rekod ${rec.name}`}
                              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ui-border bg-white px-3 text-micro font-medium text-charcoal hover:border-plum hover:text-plum cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Padam</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
