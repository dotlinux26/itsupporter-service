CREATE TABLE order_change_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('RESCHEDULE', 'CANCEL')),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
  original_scheduled_date TEXT NOT NULL,
  original_scheduled_start TEXT NOT NULL,
  original_scheduled_end TEXT NOT NULL,
  original_technician_id INTEGER REFERENCES users(id),
  original_status TEXT NOT NULL,
  requested_date TEXT,
  requested_start TEXT,
  requested_end TEXT,
  customer_note TEXT CHECK (customer_note IS NULL OR length(customer_note) <= 1000),
  review_note TEXT CHECK (review_note IS NULL OR length(review_note) <= 1000),
  cancellation_fee_percent INTEGER NOT NULL DEFAULT 0 CHECK (cancellation_fee_percent = 0),
  cancellation_fee_amount INTEGER NOT NULL DEFAULT 0 CHECK (cancellation_fee_amount = 0),
  is_near_time INTEGER NOT NULL DEFAULT 0 CHECK (is_near_time IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  CHECK ((type = 'RESCHEDULE' AND requested_date IS NOT NULL AND requested_start IS NOT NULL AND requested_end IS NOT NULL)
    OR (type = 'CANCEL' AND requested_date IS NULL AND requested_start IS NULL AND requested_end IS NULL)),
  CHECK ((status = 'PENDING' AND reviewed_at IS NULL AND reviewed_by IS NULL)
    OR (status != 'PENDING' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL))
);
CREATE UNIQUE INDEX idx_order_change_requests_one_pending ON order_change_requests(order_id) WHERE status = 'PENDING';
CREATE INDEX idx_order_change_requests_order ON order_change_requests(order_id, created_at DESC, id DESC);
