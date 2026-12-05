CREATE TABLE technician_booking_invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  technician_id INTEGER NOT NULL REFERENCES users(id),
  package_id INTEGER NOT NULL REFERENCES service_packages(id),
  price INTEGER NOT NULL CHECK (price >= 0),
  duration_minutes INTEGER NOT NULL,
  scheduled_date TEXT NOT NULL,
  scheduled_start TEXT NOT NULL,
  scheduled_end TEXT NOT NULL,
  location TEXT NOT NULL,
  note TEXT,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  order_id INTEGER REFERENCES orders(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_booking_invitations_technician
  ON technician_booking_invitations(technician_id, created_at);
