ALTER TABLE jobs ADD COLUMN mode TEXT DEFAULT 'Tại chỗ';
--> statement-breakpoint
ALTER TABLE jobs ADD COLUMN unit TEXT DEFAULT 'dự án';
--> statement-breakpoint
CREATE TABLE saved_jobs (owner TEXT NOT NULL, job_id TEXT NOT NULL, PRIMARY KEY (owner, job_id));
--> statement-breakpoint
CREATE TABLE partners (owner TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE referrals (owner TEXT NOT NULL, role TEXT NOT NULL, code TEXT NOT NULL, PRIMARY KEY(owner, role));
--> statement-breakpoint
CREATE TABLE businesses (owner TEXT PRIMARY KEY, name TEXT NOT NULL, plan TEXT);
