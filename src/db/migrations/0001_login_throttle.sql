CREATE TABLE "login_throttles" (
	"key_hash" varchar(64) PRIMARY KEY NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"locked_until" timestamp with time zone,
	CONSTRAINT "login_throttles_failures_range" CHECK ("login_throttles"."failures" >= 0)
);
