CREATE TYPE "public"."exercise_scope" AS ENUM('central', 'private');--> statement-breakpoint
CREATE TYPE "public"."muscle_group" AS ENUM('chest', 'back', 'legs', 'shoulders', 'biceps', 'triceps', 'core', 'glutes', 'cardio', 'mobility');--> statement-breakpoint
CREATE TABLE "exercise_authorizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exercise_id" uuid NOT NULL,
	"grantee_trainer_id" uuid NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" "exercise_scope" NOT NULL,
	"owner_trainer_id" uuid,
	"name" varchar(120) NOT NULL,
	"description" text,
	"muscle_group" "muscle_group" NOT NULL,
	"default_sets" integer,
	"default_reps" varchar(20),
	"default_rest_seconds" integer,
	"default_load_kg" numeric(6, 2),
	"image_url" varchar(500),
	"video_url" varchar(500),
	"is_demo" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercises_scope_owner_consistency" CHECK (("exercises"."scope" = 'central' AND "exercises"."owner_trainer_id" IS NULL)
        OR ("exercises"."scope" = 'private' AND "exercises"."owner_trainer_id" IS NOT NULL)),
	CONSTRAINT "exercises_default_sets_range" CHECK ("exercises"."default_sets" IS NULL OR "exercises"."default_sets" BETWEEN 1 AND 20),
	CONSTRAINT "exercises_rest_range" CHECK ("exercises"."default_rest_seconds" IS NULL OR "exercises"."default_rest_seconds" BETWEEN 0 AND 600),
	CONSTRAINT "exercises_media_https" CHECK (("exercises"."image_url" IS NULL OR "exercises"."image_url" LIKE 'https://%')
        AND ("exercises"."video_url" IS NULL OR "exercises"."video_url" LIKE 'https://%'))
);
--> statement-breakpoint
ALTER TABLE "exercise_authorizations" ADD CONSTRAINT "exercise_authorizations_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_authorizations" ADD CONSTRAINT "exercise_authorizations_grantee_trainer_id_users_id_fk" FOREIGN KEY ("grantee_trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_owner_trainer_id_users_id_fk" FOREIGN KEY ("owner_trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exercise_authorizations_active_unique" ON "exercise_authorizations" USING btree ("exercise_id","grantee_trainer_id") WHERE "exercise_authorizations"."revoked_at" IS NULL;--> statement-breakpoint
CREATE INDEX "exercises_owner_idx" ON "exercises" USING btree ("owner_trainer_id","archived_at");--> statement-breakpoint
CREATE INDEX "exercises_scope_group_idx" ON "exercises" USING btree ("scope","muscle_group");