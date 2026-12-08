CREATE TABLE dossiers (owner TEXT PRIMARY KEY, data TEXT NOT NULL);
--> statement-breakpoint
ALTER TABLE deals ADD COLUMN dossier TEXT;
