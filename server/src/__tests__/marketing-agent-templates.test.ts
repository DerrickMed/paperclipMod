import { describe, expect, it } from "vitest";
import { marketingAgentTemplateService } from "../services/marketing/agent-templates.js";

describe("marketingAgentTemplateService", () => {
  const svc = marketingAgentTemplateService();

  describe("list()", () => {
    it("returns all expected template types", () => {
      const templates = svc.list();
      const ids = templates.map((t) => t.id);
      expect(ids).toContain("cmo_agent");
      expect(ids).toContain("content_strategist_agent");
      expect(ids).toContain("content_writer_agent");
      expect(ids).toContain("creative_agent");
      expect(ids).toContain("seo_agent");
      expect(ids).toContain("analytics_agent");
      expect(ids).toContain("distribution_agent");
      expect(ids).toContain("research_agent");
      expect(ids).toContain("growth_experiment_agent");
      expect(ids).toContain("paid_media_agent");
      expect(ids).toContain("email_marketing_agent");
    });

    it("does not expose internal promptTemplate on listed items", () => {
      const templates = svc.list();
      for (const t of templates) {
        expect((t as unknown as Record<string, unknown>).promptTemplate).toBeUndefined();
      }
    });

    it("every template has non-empty typicalTools", () => {
      const templates = svc.list();
      for (const t of templates) {
        expect(t.typicalTools.length).toBeGreaterThan(0);
      }
    });
  });

  describe("get()", () => {
    it("returns a specific template by id", () => {
      const t = svc.get("paid_media_agent");
      expect(t).not.toBeNull();
      expect(t?.name).toBeTruthy();
      expect(t?.typicalTools).toContain("google_ads");
      expect(t?.typicalTools).toContain("meta_ads");
    });

    it("returns null for unknown template id", () => {
      const t = svc.get("nonexistent" as never);
      expect(t).toBeNull();
    });
  });

  describe("createHireDraft()", () => {
    it("creates a hire draft for paid_media_agent with no existing agents", () => {
      const draft = svc.createHireDraft("paid_media_agent", {
        existingAgents: [],
      });
      expect(draft).not.toBeNull();
      expect(draft!.name).toBeTruthy();
      expect(draft!.role).toBeTruthy();
      expect(draft!.metadata?.marketingTemplateId).toBe("paid_media_agent");
    });

    it("creates a hire draft for email_marketing_agent", () => {
      const draft = svc.createHireDraft("email_marketing_agent", {
        existingAgents: [],
      });
      expect(draft).not.toBeNull();
      expect(draft!.name).toBeTruthy();
      expect(draft!.metadata?.marketingTemplateId).toBe("email_marketing_agent");
    });

    it("deduplicates name when an agent with the same name exists", () => {
      const draft = svc.createHireDraft("content_strategist_agent", {
        existingAgents: [{
          id: "existing-1",
          name: "Content Strategist",
          role: "content_strategist",
          status: "idle",
          adapterType: "cursor",
          adapterConfig: null,
          runtimeConfig: null,
        }],
      });
      expect(draft).not.toBeNull();
      expect(draft!.name).not.toBe("Content Strategist");
    });

    it("uses explicit manager via reportsTo", () => {
      const managerId = "mgr-123";
      const draft = svc.createHireDraft("analytics_agent", {
        existingAgents: [{
          id: managerId,
          name: "CMO",
          role: "cmo",
          status: "idle",
          adapterType: "cursor",
          adapterConfig: null,
          runtimeConfig: null,
        }],
        reportsTo: managerId,
      });
      expect(draft).not.toBeNull();
      expect(draft!.reportsTo).toBe(managerId);
    });
  });

  describe("pods", () => {
    it("lists available pods including full_marketing_pod", () => {
      const pods = svc.listPods();
      const ids = pods.map((p) => p.id);
      expect(ids).toContain("full_marketing_pod");
    });

    it("createPodHireDrafts returns drafts for all template ids in the pod", () => {
      const pods = svc.listPods();
      const fullPod = pods.find((p) => p.id === "full_marketing_pod");
      expect(fullPod).toBeDefined();

      const drafts = svc.createPodHireDrafts("full_marketing_pod", {
        existingAgents: [],
      });
      expect(drafts).not.toBeNull();
      expect(drafts!.length).toBe(fullPod!.templateIds.length);
    });

    it("returns null for unknown pod id", () => {
      const drafts = svc.createPodHireDrafts("nonexistent_pod" as never, {
        existingAgents: [],
      });
      expect(drafts).toBeNull();
    });
  });
});
