CREATE TABLE "marketing_ad_spend_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"campaign_id" uuid,
	"channel_id" uuid,
	"agent_id" uuid,
	"platform" text NOT NULL,
	"external_campaign_id" text,
	"spend_cents" integer NOT NULL,
	"impressions" integer DEFAULT 0 NOT NULL,
	"clicks" integer DEFAULT 0 NOT NULL,
	"conversions" integer DEFAULT 0 NOT NULL,
	"revenue_attr_cents" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "marketing_ad_spend_events" ADD CONSTRAINT "marketing_ad_spend_events_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_ad_spend_events" ADD CONSTRAINT "marketing_ad_spend_events_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_ad_spend_events" ADD CONSTRAINT "marketing_ad_spend_events_channel_id_marketing_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."marketing_channels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_ad_spend_events" ADD CONSTRAINT "marketing_ad_spend_events_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ad_spend_company_occurred_idx" ON "marketing_ad_spend_events" USING btree ("company_id","occurred_at");--> statement-breakpoint
CREATE INDEX "ad_spend_company_platform_idx" ON "marketing_ad_spend_events" USING btree ("company_id","platform");--> statement-breakpoint
CREATE INDEX "ad_spend_company_campaign_idx" ON "marketing_ad_spend_events" USING btree ("company_id","campaign_id");
