ALTER TABLE "companies" ADD COLUMN "marketing_activation_status" text DEFAULT 'locked' NOT NULL;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "marketing_activation_key_hash" text;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "marketing_activated_at" timestamp with time zone;