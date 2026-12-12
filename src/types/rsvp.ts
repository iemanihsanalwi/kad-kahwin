export type RsvpAttendance = 'Hadir' | 'Tidak Hadir';

export interface RsvpSubmissionPayload {
  name: string;
  phone: string;
  attendance: RsvpAttendance;
  pax: number;
  ucapan: string;
  website?: string;
}

export interface RsvpRecord {
  id: number;
  name: string;
  phone: string;
  attendance: RsvpAttendance;
  pax: number;
  ucapan: string;
  created_at: string;
  updated_at: string;
}

export interface RsvpSummary {
  totalRecords: number;
  hadirCount: number;
  tidakHadirCount: number;
  totalPax: number;
}

export interface AdminRsvpResponse {
  summary: RsvpSummary;
  records: RsvpRecord[];
  truncated?: boolean;
}
