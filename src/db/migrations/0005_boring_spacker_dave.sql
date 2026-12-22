CREATE TYPE "public"."schedule_kind" AS ENUM('fixed_period', 'flexible_start');--> statement-breakpoint
CREATE TYPE "public"."workout_assignment_status" AS ENUM('scheduled', 'in_progress', 'completed', 'not_done');--> statement-breakpoint
CREATE TYPE "public"."workout_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TABLE "workout_assignment_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"exercise_id" uuid,
	"exercise_name" varchar(120) NOT NULL,
	"muscle_group" "muscle_group" NOT NULL,
	"sets" integer NOT NULL,
	"reps" varchar(20),
	"rest_seconds" integer NOT NULL,
	"load_kg" numeric(6, 2),
	"notes" text,
	CONSTRAINT "workout_assignment_items_sets_range" CHECK ("workout_assignment_items"."sets" BETWEEN 1 AND 20),
	CONSTRAINT "workout_assignment_items_rest_range" CHECK ("workout_assignment_items"."rest_seconds" BETWEEN 0 AND 600)
);
--> statement-breakpoint
CREATE TABLE "workout_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workout_id" uuid NOT NULL,
	"trainer_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"workout_name" varchar(120) NOT NULL,
	"schedule_kind" "schedule_kind" NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"chosen_start_date" date,
	"status" "workout_assignment_status" DEFAULT 'scheduled' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_assignments_period_order" CHECK ("workout_assignments"."period_end" >= "workout_assignments"."period_start"),
	CONSTRAINT "workout_assignments_flexible_window" CHECK ("workout_assignments"."schedule_kind" = 'fixed_period' OR "workout_assignments"."period_end" - "workout_assignments"."period_start" <= 6),
	CONSTRAINT "workout_assignments_chosen_start_only_flexible" CHECK ("workout_assignments"."chosen_start_date" IS NULL OR "workout_assignments"."schedule_kind" = 'flexible_start')
);
--> statement-breakpoint
CREATE TABLE "workout_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workout_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"exercise_id" uuid NOT NULL,
	"sets" integer NOT NULL,
	"reps" varchar(20),
	"rest_seconds" integer NOT NULL,
	"load_kg" numeric(6, 2),
	"notes" text,
	CONSTRAINT "workout_items_position_positive" CHECK ("workout_items"."position" >= 1),
	CONSTRAINT "workout_items_sets_range" CHECK ("workout_items"."sets" BETWEEN 1 AND 20),
	CONSTRAINT "workout_items_rest_range" CHECK ("workout_items"."rest_seconds" BETWEEN 0 AND 600)
);
--> statement-breakpoint
CREATE TABLE "workouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text,
	"status" "workout_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workout_assignment_items" ADD CONSTRAINT "workout_assignment_items_assignment_id_workout_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."workout_assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_assignment_items" ADD CONSTRAINT "workout_assignment_items_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_assignments" ADD CONSTRAINT "workout_assignments_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_assignments" ADD CONSTRAINT "workout_assignments_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_assignments" ADD CONSTRAINT "workout_assignments_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_items" ADD CONSTRAINT "workout_items_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_items" ADD CONSTRAINT "workout_items_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "workout_assignment_items_position_unique" ON "workout_assignment_items" USING btree ("assignment_id","position");--> statement-breakpoint
CREATE INDEX "workout_assignments_student_idx" ON "workout_assignments" USING btree ("student_id","status");--> statement-breakpoint
CREATE INDEX "workout_assignments_trainer_idx" ON "workout_assignments" USING btree ("trainer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workout_items_position_unique" ON "workout_items" USING btree ("workout_id","position");--> statement-breakpoint
CREATE INDEX "workouts_trainer_status_idx" ON "workouts" USING btree ("trainer_id","status");