CREATE TYPE "public"."dsa_problem_status" AS ENUM('unseen', 'attempted', 'solved_with_help', 'solved_clean', 'mastered');--> statement-breakpoint
CREATE TYPE "public"."dsa_revision_outcome" AS ENUM('again', 'hard', 'good', 'easy');--> statement-breakpoint
CREATE TABLE "auth_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL,
	"next_path" text DEFAULT '/dsa' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "dsa_daily_activity" (
	"owner_id" text NOT NULL,
	"date" date NOT NULL,
	"problems_solved" integer DEFAULT 0 NOT NULL,
	"problems_attempted" integer DEFAULT 0 NOT NULL,
	"revisions_completed" integer DEFAULT 0 NOT NULL,
	"lessons_completed" integer DEFAULT 0 NOT NULL,
	"minutes_studied" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "dsa_daily_activity_owner_id_date_pk" PRIMARY KEY("owner_id","date")
);
--> statement-breakpoint
CREATE TABLE "dsa_lesson_progress" (
	"owner_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"phase_order" integer NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"completed_sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_visited_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"notes" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dsa_lesson_progress_owner_id_lesson_id_pk" PRIMARY KEY("owner_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "dsa_mock_interviews" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"duration_minutes" integer NOT NULL,
	"problem_ids" jsonb NOT NULL,
	"results" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"overall_score" real,
	"notes" text DEFAULT '' NOT NULL,
	"sandbox_metadata" jsonb
);
--> statement-breakpoint
CREATE TABLE "dsa_problem_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"problem_id" integer NOT NULL,
	"attempted_at" timestamp with time zone NOT NULL,
	"status_after" "dsa_problem_status" NOT NULL,
	"duration_minutes" integer DEFAULT 0 NOT NULL,
	"used_hint" boolean DEFAULT false NOT NULL,
	"passed_all_tests" boolean DEFAULT false NOT NULL,
	"language" text DEFAULT 'python' NOT NULL,
	"complexity_notes" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dsa_revision_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"problem_id" integer NOT NULL,
	"reviewed_at" timestamp with time zone NOT NULL,
	"outcome" "dsa_revision_outcome" NOT NULL,
	"duration_minutes" integer DEFAULT 0 NOT NULL,
	"confidence_score" integer DEFAULT 3 NOT NULL,
	"next_review_at" timestamp with time zone NOT NULL,
	"notes" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dsa_study_goals" (
	"owner_id" text PRIMARY KEY NOT NULL,
	"daily_problem_target" integer DEFAULT 2 NOT NULL,
	"weekly_problem_target" integer DEFAULT 10 NOT NULL,
	"daily_minutes_target" integer DEFAULT 60 NOT NULL,
	"target_date" date,
	"interview_focus" text DEFAULT 'general' NOT NULL,
	"preferred_language" text DEFAULT 'python' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dsa_user_problem_progress" (
	"owner_id" text NOT NULL,
	"problem_id" integer NOT NULL,
	"status" "dsa_problem_status" DEFAULT 'unseen' NOT NULL,
	"first_solved_at" timestamp with time zone,
	"last_attempted_at" timestamp with time zone,
	"last_reviewed_at" timestamp with time zone,
	"next_review_at" timestamp with time zone,
	"ease_factor" real DEFAULT 2.5 NOT NULL,
	"interval_days" integer DEFAULT 0 NOT NULL,
	"repetition_count" integer DEFAULT 0 NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"revision_count" integer DEFAULT 0 NOT NULL,
	"personal_notes" text DEFAULT '' NOT NULL,
	"code_snippet" text DEFAULT '' NOT NULL,
	"bookmarked" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dsa_user_problem_progress_owner_id_problem_id_pk" PRIMARY KEY("owner_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "topics" ADD COLUMN "honesty_note" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_tokens_email_created_idx" ON "auth_tokens" USING btree ("email","created_at");--> statement-breakpoint
CREATE INDEX "dsa_daily_activity_owner_idx" ON "dsa_daily_activity" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "dsa_lesson_progress_owner_idx" ON "dsa_lesson_progress" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "dsa_mock_interviews_owner_time_idx" ON "dsa_mock_interviews" USING btree ("owner_id","started_at");--> statement-breakpoint
CREATE INDEX "dsa_problem_attempts_owner_problem_idx" ON "dsa_problem_attempts" USING btree ("owner_id","problem_id");--> statement-breakpoint
CREATE INDEX "dsa_problem_attempts_owner_time_idx" ON "dsa_problem_attempts" USING btree ("owner_id","attempted_at");--> statement-breakpoint
CREATE INDEX "dsa_revision_attempts_owner_problem_idx" ON "dsa_revision_attempts" USING btree ("owner_id","problem_id");--> statement-breakpoint
CREATE INDEX "dsa_revision_attempts_owner_time_idx" ON "dsa_revision_attempts" USING btree ("owner_id","reviewed_at");--> statement-breakpoint
CREATE INDEX "dsa_problem_progress_owner_idx" ON "dsa_user_problem_progress" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "dsa_problem_progress_review_idx" ON "dsa_user_problem_progress" USING btree ("owner_id","next_review_at");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" USING btree ("expires_at");