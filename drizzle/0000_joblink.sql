CREATE TABLE profiles (owner TEXT PRIMARY KEY, answers TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE jobs (id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, trade TEXT NOT NULL, place TEXT NOT NULL, price INTEGER NOT NULL, description TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE posts (id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE comments (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, owner TEXT NOT NULL, body TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE deals (id TEXT PRIMARY KEY, owner TEXT NOT NULL, job_id TEXT NOT NULL, title TEXT NOT NULL, price INTEGER NOT NULL, answers TEXT NOT NULL, stage INTEGER NOT NULL DEFAULT 0, UNIQUE(owner, job_id));
--> statement-breakpoint
CREATE TABLE deposits (id TEXT PRIMARY KEY, owner TEXT NOT NULL, amount INTEGER NOT NULL, expires INTEGER NOT NULL, settled TEXT CHECK(settled = 'fee'), interviewed INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX deposits_by_owner ON deposits(owner, expires);
