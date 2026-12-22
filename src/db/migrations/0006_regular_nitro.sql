CREATE TYPE "public"."workout_execution_status" AS ENUM('running', 'paused', 'finished');--> statement-breakpoint
CREATE TABLE "workout_execution_loads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"execution_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"set_number" integer NOT NULL,
	"load_kg" numeric(6, 2) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_execution_loads_set_range" CHECK ("workout_execution_loads"."set_number" BETWEEN 0 AND 20),
	CONSTRAINT "workout_execution_loads_load_nonneg" CHECK ("workout_execution_loads"."load_kg" >= 0)
);
--> statement-breakpoint
CREATE TABLE "workout_executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"status" "workout_execution_status" NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"paused_at" timestamp with time zone,
	"paused_ms" integer DEFAULT 0 NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_seconds" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_executions_assignment_id_unique" UNIQUE("assignment_id"),
	CONSTRAINT "workout_executions_paused_ms_nonneg" CHECK ("workout_executions"."paused_ms" >= 0),
	CONSTRAINT "workout_executions_finish_consistency" CHECK (("workout_executions"."status" = 'finished') = ("workout_executions"."finished_at" IS NOT NULL)),
	CONSTRAINT "workout_executions_pause_consistency" CHECK (("workout_executions"."status" = 'paused') = ("workout_executions"."paused_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "workout_execution_loads" ADD CONSTRAINT "workout_execution_loads_execution_id_workout_executions_id_fk" FOREIGN KEY ("execution_id") REFERENCES "public"."workout_executions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_execution_loads" ADD CONSTRAINT "workout_execution_loads_item_id_workout_assignment_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."workout_assignment_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_executions" ADD CONSTRAINT "workout_executions_assignment_id_workout_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."workout_assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "workout_execution_loads_unique" ON "workout_execution_loads" USING btree ("execution_id","item_id","set_number");