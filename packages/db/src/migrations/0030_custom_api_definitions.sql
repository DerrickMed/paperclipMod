CREATE TABLE "company_api_definitions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL,
  "name" text NOT NULL,
  "label" text NOT NULL,
  "description" text,
  "required_secret_names" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "base_url" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "company_api_definitions" ADD CONSTRAINT "company_api_definitions_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "company_api_definitions_company_name_uq" ON "company_api_definitions" USING btree ("company_id","name");
--> statement-breakpoint
CREATE INDEX "company_api_definitions_company_idx" ON "company_api_definitions" USING btree ("company_id");
