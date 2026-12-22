CREATE TYPE "public"."relationship_ended_by" AS ENUM('trainer', 'student');--> statement-breakpoint
CREATE TYPE "public"."relationship_status" AS ENUM('active', 'ended');--> statement-breakpoint
CREATE TABLE "blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"blocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unblocked_at" timestamp with time zone,
	CONSTRAINT "blocks_not_self" CHECK ("blocks"."trainer_id" <> "blocks"."student_id")
);
--> statement-breakpoint
CREATE TABLE "connection_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"consumed_by_student_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connection_codes_consumption_consistency" CHECK (("connection_codes"."consumed_at" IS NULL) = ("connection_codes"."consumed_by_student_id" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" "relationship_status" DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_by" "relationship_ended_by",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "relationships_not_self" CHECK ("relationships"."trainer_id" <> "relationships"."student_id"),
	CONSTRAINT "relationships_end_consistency" CHECK (("relationships"."status" = 'active' AND "relationships"."ended_at" IS NULL AND "relationships"."ended_by" IS NULL)
        OR ("relationships"."status" = 'ended' AND "relationships"."ended_at" IS NOT NULL AND "relationships"."ended_by" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "trainers" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"activated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"activated_by" varchar(60) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connection_codes" ADD CONSTRAINT "connection_codes_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connection_codes" ADD CONSTRAINT "connection_codes_consumed_by_student_id_users_id_fk" FOREIGN KEY ("consumed_by_student_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trainers" ADD CONSTRAINT "trainers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "blocks_active_pair_unique" ON "blocks" USING btree ("trainer_id","student_id") WHERE "blocks"."unblocked_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "connection_codes_hash_unique" ON "connection_codes" USING btree ("code_hash");--> statement-breakpoint
CREATE INDEX "connection_codes_trainer_idx" ON "connection_codes" USING btree ("trainer_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "relationships_active_pair_unique" ON "relationships" USING btree ("trainer_id","student_id") WHERE "relationships"."status" = 'active';--> statement-breakpoint
CREATE INDEX "relationships_student_status_idx" ON "relationships" USING btree ("student_id","status");--> statement-breakpoint
CREATE INDEX "relationships_trainer_status_idx" ON "relationships" USING btree ("trainer_id","status");