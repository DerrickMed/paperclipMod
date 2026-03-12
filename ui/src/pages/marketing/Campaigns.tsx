import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Target, CalendarRange, FileText, Plus, Trash2 } from "lucide-react";
import { marketingApi } from "@/api/marketing";
import { useCompany } from "@/context/CompanyContext";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { queryKeys } from "@/lib/queryKeys";
import { formatDate } from "@/lib/utils";
import { MetricCard } from "@/components/MetricCard";
import { StatusBadge } from "@/components/StatusBadge";
import { EntityRow } from "@/components/EntityRow";
import { EmptyState } from "@/components/EmptyState";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { NewCampaignDialog } from "@/components/marketing/NewCampaignDialog";

export function MarketingCampaigns() {
  const [newCampaignOpen, setNewCampaignOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "Campaigns" }]);
  }, [setBreadcrumbs]);

  const overviewQuery = useQuery({
    queryKey: queryKeys.marketing.overview(selectedCompanyId!),
    queryFn: () => marketingApi.overview(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const campaignsQuery = useQuery({
    queryKey: queryKeys.marketing.campaigns(selectedCompanyId!),
    queryFn: () => marketingApi.campaigns(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => marketingApi.deleteCampaign(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.campaigns(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      setConfirmDeleteId(null);
    },
  });

  if (!selectedCompanyId) {
    return <EmptyState icon={Megaphone} message="Select a company to view marketing campaigns." />;
  }

  if (overviewQuery.isLoading || campaignsQuery.isLoading) {
    return <PageSkeleton variant="list" />;
  }

  const overview = overviewQuery.data;
  const campaigns = campaignsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Campaigns</h1>
        <Button size="sm" onClick={() => setNewCampaignOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          New campaign
        </Button>
      </div>
      <NewCampaignDialog open={newCampaignOpen} onOpenChange={setNewCampaignOpen} />
      {overview && (
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          <MetricCard icon={Megaphone} value={overview.campaigns.total} label="Campaigns" />
          <MetricCard icon={Target} value={overview.campaigns.active} label="Active" />
          <MetricCard icon={CalendarRange} value={overview.campaigns.planned} label="Planned" />
          <MetricCard icon={FileText} value={overview.assets.published} label="Published Assets" />
        </div>
      )}

      {campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          message="No marketing campaigns yet."
          action="New campaign"
          onAction={() => setNewCampaignOpen(true)}
        />
      ) : (
        <div className="border border-border">
          {campaigns.map((campaign) => {
            const isConfirming = confirmDeleteId === campaign.id;
            return isConfirming ? (
              <div
                key={campaign.id}
                className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border last:border-b-0 bg-destructive/5"
              >
                <p className="text-sm text-destructive font-medium truncate">
                  Delete &ldquo;{campaign.name}&rdquo;? This cannot be undone.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={deleteMutation.isPending}>
                    Cancel
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(campaign.id)} disabled={deleteMutation.isPending}>
                    {deleteMutation.isPending ? "Deleting…" : "Delete"}
                  </Button>
                </div>
              </div>
            ) : (
              <EntityRow
                key={campaign.id}
                title={campaign.name}
                subtitle={[
                  campaign.objective,
                  campaign.startDate ? `Starts ${formatDate(campaign.startDate)}` : null,
                  campaign.openTasks != null ? `${campaign.openTasks} workflow tasks` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <div className="flex items-center gap-2">
                    <StatusBadge status={campaign.status} />
                    <button
                      className="text-muted-foreground hover:text-destructive transition-colors p-0.5"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmDeleteId(campaign.id); }}
                      title="Delete campaign"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                }
                to={`/marketing/campaigns/${campaign.id}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
