-- D1 schema for the visitor counter. Apply once: paste into the D1 console, or `wrangler d1 execute winkleqr-stats --file schema.sql`.
-- salts:      one random value per UTC day; older ones are deleted, so a fingerprint can never be recomputed or linked.
-- visitors:   today's fingerprints only (older days are deleted), so each person counts once per day.
-- days:       unique visitors per day, kept up to date by the trigger, so totals never re-count fingerprints.
-- page_views: views per page per day.
CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS visitors (day TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (day, hash)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS page_views (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL, PRIMARY KEY (day, path)) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS count_visitor AFTER INSERT ON visitors BEGIN
  INSERT INTO days (day, visitors) VALUES (NEW.day, 1) ON CONFLICT (day) DO UPDATE SET visitors = visitors + 1;
END;
