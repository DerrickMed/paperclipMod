import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Layers3, Network, UserPlus, Wrench } from "lucide-react";
import { agentsApi, type OrgNode } from "@/api/agents";
import { marketingApi } from "@/api/marketing";
import { EmptyState } from "@/components/EmptyState";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { useToast } from "@/context/ToastContext";
import { queryKeys } from "@/lib/queryKeys";
import { agentUrl } from "@/lib/utils";

function OrgNodeCard({ node, depth = 0 }: { node: OrgNode; depth?: number }) {
  return (
    <div className="space-y-3">
      <div
        className="rounded-md border border-border bg-card px-4 py-3"
        style={{ marginLeft: `${depth * 20}px` }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{node.name}</div>
            <div className="truncate text-xs text-muted-foreground">{node.role}</div>
          </div>
          <StatusBadge status={node.status} />
        </div>
      </div>
      {node.reports.map((report) => (
        <OrgNodeCard key={report.id} node={report} depth={depth + 1} />
      ))}
    </div>
  );
}

export function MarketingOrg() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [pendingPodId, setPendingPodId] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "Org" }]);
  }, [setBreadcrumbs]);

  const orgQuery = useQuery({
    queryKey: queryKeys.org(selectedCompanyId!),
    queryFn: () => agentsApi.org(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const templatesQuery = useQuery({
    queryKey: queryKeys.marketing.agentTemplates(selectedCompanyId!),
    queryFn: () => marketingApi.agentTemplates(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const podsQuery = useQuery({
    queryKey: queryKeys.marketing.pods(selectedCompanyId!),
    queryFn: () => marketingApi.pods(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const hireTemplate = useMutation({
    mutationFn: async (templateId: string) => {
      const draft = await marketingApi.createTemplateHireDraft(selectedCompanyId!, templateId);
      return agentsApi.hire(selectedCompanyId!, draft);
    },
    onMutate: (templateId) => {
      setPendingTemplateId(templateId);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.list(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.approvals.list(selectedCompanyId!) });
      pushToast({
        tone: "success",
        title: result.approval ? "Hire request created" : "Marketing agent hired",
        body: result.approval
          ? `${result.agent.name} was created and is waiting for approval.`
          : `${result.agent.name} is now part of the company org.`,
        action: {
          label: result.approval ? "Open approval" : "Open agent",
          href: result.approval ? `/approvals/${result.approval.id}` : agentUrl(result.agent),
        },
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Failed to hire marketing agent",
        body: error instanceof Error ? error.message : "Unknown error",
      });
    },
    onSettled: () => {
      setPendingTemplateId(null);
    },
  });

  const hirePod = useMutation({
    mutationFn: (podId: string) => marketingApi.hirePod(selectedCompanyId!, podId),
    onMutate: (podId) => {
      setPendingPodId(podId);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.list(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.approvals.list(selectedCompanyId!) });
      const created = result.results.length;
      const approvals = result.results.filter((entry) => entry.approval).length;
      const firstApproval = result.results.find((entry) => entry.approval)?.approval ?? null;
      const firstAgent = result.results[0]?.agent ?? null;
      pushToast({
        tone: "success",
        title: approvals > 0 ? "Marketing pod hire requests created" : "Marketing pod hired",
        body:
          approvals > 0
            ? `${created} agents were created. ${approvals} approval requests are waiting for board review.`
            : `${created} agents were added to the marketing org.`,
        action:
          firstApproval != null
            ? { label: "Open approval", href: `/approvals/${firstApproval.id}` }
            : firstAgent != null
              ? { label: "Open first agent", href: agentUrl(firstAgent) }
              : undefined,
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Failed to hire marketing pod",
        body: error instanceof Error ? error.message : "Unknown error",
      });
    },
    onSettled: () => {
      setPendingPodId(null);
    },
  });

  if (!selectedCompanyId) {
    return <EmptyState icon={Network} message="Select a company to view the marketing org." />;
  }

  if (orgQuery.isLoading || templatesQuery.isLoading || podsQuery.isLoading) {
    return <PageSkeleton variant="org-chart" />;
  }

  const roots = orgQuery.data ?? [];
  const templates = templatesQuery.data ?? [];
  const pods = podsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Live Org Tree</h2>
        {roots.length === 0 ? (
          <EmptyState icon={Network} message="No agents yet. Hire a CMO and supporting specialists to build the marketing org." />
        ) : (
          <div className="space-y-4">
            {roots.map((root) => (
              <OrgNodeCard key={root.id} node={root} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Starter Pods</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {pods.map((pod) => (
            <div key={pod.id} className="rounded-md border border-border bg-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Layers3 className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-sm font-semibold">{pod.name}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">{pod.description}</p>
                </div>
                <Button size="sm" onClick={() => hirePod.mutate(pod.id)} disabled={hirePod.isPending}>
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  {pendingPodId === pod.id ? "Hiring..." : "Hire Pod"}
                </Button>
              </div>
              <div className="text-xs text-muted-foreground">
                Creates: {pod.templateIds.map((templateId) => templateId.replace(/_/g, " ")).join(", ")}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Built-In Marketing Templates</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {templates.map((template) => (
            <div key={template.id} className="rounded-md border border-border bg-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-sm font-semibold">{template.name}</h3>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Hires as {template.hireDefaults.title}
                    {template.hireDefaults.reportsToRole ? (
                      <span> reporting to {template.hireDefaults.reportsToRole.toUpperCase()} when available</span>
                    ) : null}
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => hireTemplate.mutate(template.id)}
                  disabled={hireTemplate.isPending}
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  {pendingTemplateId === template.id ? "Hiring..." : "Hire"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{template.hireDefaults.capabilities}</p>
              <div className="space-y-1">
                {template.responsibilities.map((item) => (
                  <div key={item} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <ArrowRight className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
