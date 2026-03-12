CREATE TABLE "marketing_audience_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"persona" text,
	"pains" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"channel_preferences" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"project_id" uuid,
	"goal_id" uuid,
	"lead_agent_id" uuid,
	"name" text NOT NULL,
	"brief" text,
	"objective" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"cadence" text,
	"primary_metric" text,
	"target_value" integer,
	"budget_cents" integer,
	"start_date" date,
	"end_date" date,
	"channel_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"segment_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_channels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"description" text,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_content_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"campaign_id" uuid,
	"channel_id" uuid,
	"asset_id" uuid,
	"source_issue_id" uuid,
	"owner_agent_id" uuid,
	"title" text NOT NULL,
	"summary" text,
	"content_type" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"scheduled_for" timestamp with time zone,
	"published_at" timestamp with time zone,
	"external_url" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_conversion_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"campaign_id" uuid,
	"channel_id" uuid,
	"segment_id" uuid,
	"experiment_id" uuid,
	"metric_type" text NOT NULL,
	"metric_value" double precision NOT NULL,
	"source" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_experiment_variants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"experiment_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"config" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_experiments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"campaign_id" uuid,
	"channel_id" uuid,
	"segment_id" uuid,
	"owner_agent_id" uuid,
	"hypothesis" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"success_metric" text NOT NULL,
	"baseline_value" double precision,
	"target_value" double precision,
	"summary" text,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_insights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"campaign_id" uuid,
	"experiment_id" uuid,
	"source_agent_id" uuid,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_memory_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_memory_embeddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"model" text NOT NULL,
	"dimensions" integer NOT NULL,
	"embedding" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "marketing_campaign_id" uuid;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "marketing_channel_id" uuid;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "marketing_audience_segment_id" uuid;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "marketing_experiment_id" uuid;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "marketing_work_type" text;--> statement-breakpoint
ALTER TABLE "marketing_audience_segments" ADD CONSTRAINT "marketing_audience_segments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_lead_agent_id_agents_id_fk" FOREIGN KEY ("lead_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_channels" ADD CONSTRAINT "marketing_channels_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_content_assets" ADD CONSTRAINT "marketing_content_assets_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_content_assets" ADD CONSTRAINT "marketing_content_assets_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_content_assets" ADD CONSTRAINT "marketing_content_assets_channel_id_marketing_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."marketing_channels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_content_assets" ADD CONSTRAINT "marketing_content_assets_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_content_assets" ADD CONSTRAINT "marketing_content_assets_source_issue_id_issues_id_fk" FOREIGN KEY ("source_issue_id") REFERENCES "public"."issues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_content_assets" ADD CONSTRAINT "marketing_content_assets_owner_agent_id_agents_id_fk" FOREIGN KEY ("owner_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_conversion_metrics" ADD CONSTRAINT "marketing_conversion_metrics_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_conversion_metrics" ADD CONSTRAINT "marketing_conversion_metrics_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_conversion_metrics" ADD CONSTRAINT "marketing_conversion_metrics_channel_id_marketing_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."marketing_channels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_conversion_metrics" ADD CONSTRAINT "marketing_conversion_metrics_segment_id_marketing_audience_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."marketing_audience_segments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_conversion_metrics" ADD CONSTRAINT "marketing_conversion_metrics_experiment_id_marketing_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."marketing_experiments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiment_variants" ADD CONSTRAINT "marketing_experiment_variants_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiment_variants" ADD CONSTRAINT "marketing_experiment_variants_experiment_id_marketing_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."marketing_experiments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiments" ADD CONSTRAINT "marketing_experiments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiments" ADD CONSTRAINT "marketing_experiments_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiments" ADD CONSTRAINT "marketing_experiments_channel_id_marketing_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."marketing_channels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiments" ADD CONSTRAINT "marketing_experiments_segment_id_marketing_audience_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."marketing_audience_segments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_experiments" ADD CONSTRAINT "marketing_experiments_owner_agent_id_agents_id_fk" FOREIGN KEY ("owner_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_insights" ADD CONSTRAINT "marketing_insights_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_insights" ADD CONSTRAINT "marketing_insights_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_insights" ADD CONSTRAINT "marketing_insights_experiment_id_marketing_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."marketing_experiments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_insights" ADD CONSTRAINT "marketing_insights_source_agent_id_agents_id_fk" FOREIGN KEY ("source_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_memory_documents" ADD CONSTRAINT "marketing_memory_documents_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_memory_embeddings" ADD CONSTRAINT "marketing_memory_embeddings_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_memory_embeddings" ADD CONSTRAINT "marketing_memory_embeddings_document_id_marketing_memory_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."marketing_memory_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "marketing_segments_company_name_idx" ON "marketing_audience_segments" USING btree ("company_id","name");--> statement-breakpoint
CREATE INDEX "marketing_campaigns_company_status_idx" ON "marketing_campaigns" USING btree ("company_id","status");--> statement-breakpoint
CREATE INDEX "marketing_campaigns_company_lead_idx" ON "marketing_campaigns" USING btree ("company_id","lead_agent_id");--> statement-breakpoint
CREATE INDEX "marketing_campaigns_company_project_idx" ON "marketing_campaigns" USING btree ("company_id","project_id");--> statement-breakpoint
CREATE INDEX "marketing_channels_company_type_idx" ON "marketing_channels" USING btree ("company_id","type");--> statement-breakpoint
CREATE INDEX "marketing_content_assets_company_status_idx" ON "marketing_content_assets" USING btree ("company_id","status");--> statement-breakpoint
CREATE INDEX "marketing_content_assets_company_campaign_idx" ON "marketing_content_assets" USING btree ("company_id","campaign_id");--> statement-breakpoint
CREATE INDEX "marketing_content_assets_company_schedule_idx" ON "marketing_content_assets" USING btree ("company_id","scheduled_for");--> statement-breakpoint
CREATE INDEX "marketing_metrics_company_occurred_idx" ON "marketing_conversion_metrics" USING btree ("company_id","occurred_at");--> statement-breakpoint
CREATE INDEX "marketing_metrics_company_campaign_idx" ON "marketing_conversion_metrics" USING btree ("company_id","campaign_id");--> statement-breakpoint
CREATE INDEX "marketing_metrics_company_type_idx" ON "marketing_conversion_metrics" USING btree ("company_id","metric_type");--> statement-breakpoint
CREATE INDEX "marketing_experiment_variants_company_experiment_idx" ON "marketing_experiment_variants" USING btree ("company_id","experiment_id");--> statement-breakpoint
CREATE INDEX "marketing_experiments_company_status_idx" ON "marketing_experiments" USING btree ("company_id","status");--> statement-breakpoint
CREATE INDEX "marketing_experiments_company_campaign_idx" ON "marketing_experiments" USING btree ("company_id","campaign_id");--> statement-breakpoint
CREATE INDEX "marketing_insights_company_type_idx" ON "marketing_insights" USING btree ("company_id","type");--> statement-breakpoint
CREATE INDEX "marketing_insights_company_campaign_idx" ON "marketing_insights" USING btree ("company_id","campaign_id");--> statement-breakpoint
CREATE INDEX "marketing_memory_documents_company_source_idx" ON "marketing_memory_documents" USING btree ("company_id","source_type");--> statement-breakpoint
CREATE INDEX "marketing_memory_embeddings_company_document_idx" ON "marketing_memory_embeddings" USING btree ("company_id","document_id");--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_marketing_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("marketing_campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_marketing_channel_id_marketing_channels_id_fk" FOREIGN KEY ("marketing_channel_id") REFERENCES "public"."marketing_channels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_marketing_audience_segment_id_marketing_audience_segments_id_fk" FOREIGN KEY ("marketing_audience_segment_id") REFERENCES "public"."marketing_audience_segments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_marketing_experiment_id_marketing_experiments_id_fk" FOREIGN KEY ("marketing_experiment_id") REFERENCES "public"."marketing_experiments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issues_company_marketing_campaign_idx" ON "issues" USING btree ("company_id","marketing_campaign_id");--> statement-breakpoint
CREATE INDEX "issues_company_marketing_work_type_idx" ON "issues" USING btree ("company_id","marketing_work_type");