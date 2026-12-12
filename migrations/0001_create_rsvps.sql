CREATE TABLE IF NOT EXISTS rsvps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  phone_normalized TEXT NOT NULL,
  attendance TEXT NOT NULL CHECK (attendance IN ('Hadir', 'Tidak Hadir')),
  pax INTEGER NOT NULL CHECK (pax >= 0 AND pax <= 5),
  ucapan TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rsvps_phone_normalized
  ON rsvps (phone_normalized);

CREATE INDEX IF NOT EXISTS idx_rsvps_updated_at
  ON rsvps (updated_at DESC, id DESC);
