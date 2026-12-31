-- The database of worker/fix.js (D1, jibibook-fix).
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, book TEXT NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, page INTEGER NOT NULL,
  text TEXT NOT NULL, note TEXT NOT NULL, at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'open', done INTEGER
);
CREATE INDEX IF NOT EXISTS reports_state ON reports (state, at);
CREATE TABLE IF NOT EXISTS fixes (
  id INTEGER PRIMARY KEY, book TEXT NOT NULL, n INTEGER NOT NULL, i INTEGER NOT NULL, was TEXT NOT NULL, now TEXT NOT NULL,
  at INTEGER NOT NULL, report INTEGER, prev TEXT, prev_report INTEGER
);
CREATE INDEX IF NOT EXISTS fixes_book ON fixes (book);
CREATE INDEX IF NOT EXISTS fixes_report ON fixes (report);
