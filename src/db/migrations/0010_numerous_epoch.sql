CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"comment" text NOT NULL,
	"reply_body" text,
	"replied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "reviews_rating_range" CHECK ("reviews"."rating" BETWEEN 1 AND 5),
	CONSTRAINT "reviews_comment_not_blank" CHECK (length(btrim("reviews"."comment")) > 0),
	CONSTRAINT "reviews_comment_size" CHECK (length("reviews"."comment") <= 1000),
	CONSTRAINT "reviews_reply_size" CHECK ("reviews"."reply_body" IS NULL OR length("reviews"."reply_body") <= 1000),
	CONSTRAINT "reviews_reply_consistency" CHECK (("reviews"."reply_body" IS NULL) = ("reviews"."replied_at" IS NULL)),
	CONSTRAINT "reviews_not_self" CHECK ("reviews"."trainer_id" <> "reviews"."student_id")
);
--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_trainer_id_users_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_one_per_pair_unique" ON "reviews" USING btree ("trainer_id","student_id");--> statement-breakpoint
CREATE INDEX "reviews_trainer_idx" ON "reviews" USING btree ("trainer_id","removed_at");