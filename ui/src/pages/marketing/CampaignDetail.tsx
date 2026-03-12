import { useEffect, useState } from "react";
import { useParams, useNavigate } from "@/lib/router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Rocket, Trash2 } from "lucide-react";
import { marketingApi } from "@/api/marketing";
import { useCompany } from "@/context/CompanyContext";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { queryKeys } from "@/lib/queryKeys";
import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";

export function CampaignDetail() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const campaignQuery = useQuery({
    queryKey: queryKeys.marketing.campaign(selectedCompanyId!, campaignId!),
    queryFn: () => marketingApi.campaign(selectedCompanyId!, campaignId!),
    enabled: !!selectedCompanyId && !!campaignId,
  });

  const launchCampaign = useMutation({
    mutationFn: () => {
      const today = new Date().toISOString().slice(0, 10);
      return marketingApi.updateCampaign(campaignId!, {
        status: "active",
        startDate: campaignQuery.data?.startDate ?? today,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.marketing.campaign(selectedCompanyId!, campaignId!),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.marketing.campaigns(selectedCompanyId!),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.marketing.overview(selectedCompanyId!),
      });
    },
  });

  const deleteCampaign = useMutation({
    mutationFn: () => marketingApi.deleteCampaign(campaignId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.campaigns(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      navigate("/marketing/campaigns");
    },
  });

  useEffect(() => {
    setBreadcrumbs([
      { label: "Marketing", href: "/marketing" },
      { label: "Campaigns", href: "/marketing/campaigns" },
      { label: campaignQuery.data?.name ?? campaignId ?? "Campaign" },
    ]);
  }, [setBreadcrumbs, campaignQuery.data?.name, campaignId]);

  if (!selectedCompanyId) {
    return <EmptyState icon={Megaphone} message="Select a company to view the campaign." />;
  }

  if (campaignQuery.isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  const campaign = campaignQuery.data;
  if (!campaign || campaignQuery.error) {
    return (
      <EmptyState
        icon={Megaphone}
        message={campaignQuery.error ? String(campaignQuery.error) : "Campaign not found."}
      />
    );
  }

  const canLaunch = campaign.status === "planned";
  const strategy = campaign.brief ?? campaign.objective;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">{campaign.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{campaign.objective}</p>
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge status={campaign.status} />
            {campaign.startDate && (
              <span className="text-xs text-muted-foreground">
                {campaign.status === "active" ? "Started" : "Starts"}{" "}
                {formatDate(campaign.startDate)}
              </span>
            )}
            {campaign.endDate && (
              <span className="text-xs text-muted-foreground">
                · Ends {formatDate(campaign.endDate)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canLaunch && (
            <Button
              size="sm"
              onClick={() => launchCampaign.mutate()}
              disabled={launchCampaign.isPending}
            >
              <Rocket className="h-4 w-4 mr-1.5" />
              {launchCampaign.isPending ? "Launching…" : "Launch"}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
            title="Delete campaign"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {confirmDelete && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-2.5">
          <p className="text-sm text-destructive font-medium">
            Delete this campaign? This cannot be undone.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(false)}
              disabled={deleteCampaign.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => deleteCampaign.mutate()}
              disabled={deleteCampaign.isPending}
            >
              {deleteCampaign.isPending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </div>
      )}

      {strategy && (
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-medium text-muted-foreground mb-2">Strategy</h2>
          <div className="prose prose-sm dark:prose-invert max-w-none text-foreground whitespace-pre-wrap">
            {strategy}
          </div>
        </div>
      )}

      {(campaign.openTasks ?? 0) > 0 && (
        <p className="text-sm text-muted-foreground">
          {campaign.openTasks} workflow task{campaign.openTasks !== 1 ? "s" : ""} linked
        </p>
      )}
    </div>
  );
}
