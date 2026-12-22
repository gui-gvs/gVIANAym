CREATE TYPE "public"."goal_kind" AS ENUM('personal', 'trainer');--> statement-breakpoint
CREATE TYPE "public"."goal_responsible" AS ENUM('student', 'trainer');--> statement-breakpoint
CREATE TYPE "public"."goal_status" AS ENUM('in_progress', 'achieved', 'cancelled');--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"created_by_id" uuid NOT NULL,
	"kind" "goal_kind" NOT NULL,
	"trainer_id" uuid,
	"responsible" "goal_responsible" NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text,
	"start_date" date NOT NULL,
	"due_date" date NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"status" "goal_status" DEFAULT 'in_progress' NOT NULL,
	"shared_with_trainers" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_name_not_blank" CHECK (length(btrim("goals"."name")) > 0),
	CONSTRAINT "goals_period_order" CHECK ("goals"."due_date" >= "goals"."start_date"),
	CONSTRAINT "goals_progress_range" CHECK ("goals"."progress" BETWEEN 0 AND 100),
	CONSTRAINT "goals_achieved_is_complete" CHECK ("goals"."status" <> 'achieved' OR "goals"."progress" = 100),
	CONSTRAINT "goals_kind_consistency" CHECK (("goals"."kind" = 'trainer') = ("goals"."trainer_id" IS NOT NULL)),
	CONSTRAINT "goals_personal_is_student_owned" CHECK ("goals"."kind" = 'trainer' OR ("goals"."responsible" = 'student' AND "goals"."created_by_id" = "goals"."student_id")),
	CONSTRAINT "goals_share_only_personal" CHECK ("goals"."kind" = 'personal' OR "goals"."shared_with_trainers" = false)
);
--> statement-breakpoint
CREATE TABLE "measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"recorded_on" date NOT NULL,
	"weight_kg" numeric(5, 2),
	"height_cm" numeric(5, 1),
	"chest_cm" numeric(5, 1),
	"waist_cm" numeric(5, 1),
	"hip_cm" numeric(5, 1),
	"arm_cm" numeric(5, 1),
	"thigh_cm" numeric(5, 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "measurements_has_value" CHECK (COALESCE("measurements"."weight_kg", "measurements"."height_cm", "measurements"."chest_cm", "measurements"."waist_cm", "measurements"."hip_cm", "measurements"."arm_cm", "measurements"."thigh_cm") IS NOT NULL),
	CONSTRAINT "measurements_weight_range" CHECK ("measurements"."weight_kg" IS NULL OR "measurements"."weight_kg" BETWEEN 20 AND 400),
	CONSTRAINT "measurements_height_range" CHECK ("measurements"."height_cm" IS NULL OR "measurements"."height_cm" BETWEEN 50 AND 260),
	CONSTRAINT "measurements_chest_range" CHECK ("measurements"."chest_cm" IS NULL OR "measurements"."chest_cm" BETWEEN 10 AND 300),
	CONSTRAINT "measurements_waist_range" CHECK ("measurements"."waist_cm" IS NULL OR "measurements"."waist_cm" BETWEEN 10 AND 300),
	CONSTRAINT "measurements_hip_range" CHECK ("measurements"."hip_cm" IS NULL OR "measurements"."hip_cm" BETWEEN 10 AND 300),
	CONSTRAINT "measurements_arm_range" CHECK ("measurements"."arm_cm" IS NULL OR "measurements"."arm_cm" BETWEEN 10 AND 300),
	CONSTRAINT "measurements_thigh_range" CHECK ("measurements"."thigh_cm" IS NULL OR "measurements"."thigh_cm" BETWEEN 10 AND 300)
);
--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goals_student_idx" ON "goals" USING btree ("student_id","kind");--> statement-breakpoint
CREATE INDEX "goals_trainer_idx" ON "goals" USING btree ("trainer_id","student_id");--> statement-breakpoint
CREATE INDEX "measurements_student_date_idx" ON "measurements" USING btree ("student_id","recorded_on");