import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FlaskConical, PlayCircle, ListTodo, Plus, Trash2 } from "lucide-react";
import { marketingApi } from "@/api/marketing";
import { EmptyState } from "@/components/EmptyState";
import { EntityRow } from "@/components/EntityRow";
import { MetricCard } from "@/components/MetricCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { Button } from "@/components/ui/button";
import { NewExperimentDialog } from "@/components/marketing/NewExperimentDialog";

export function MarketingExperiments() {
  const [newExperimentOpen, setNewExperimentOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "Experiments" }]);
  }, [setBreadcrumbs]);

  const overviewQuery = useQuery({
    queryKey: queryKeys.marketing.overview(selectedCompanyId!),
    queryFn: () => marketingApi.overview(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const experimentsQuery = useQuery({
    queryKey: queryKeys.marketing.experiments(selectedCompanyId!),
    queryFn: () => marketingApi.experiments(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => marketingApi.deleteExperiment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.experiments(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      setConfirmDeleteId(null);
    },
  });

  if (!selectedCompanyId) {
    return <EmptyState icon={FlaskConical} message="Select a company to view marketing experiments." />;
  }

  if (overviewQuery.isLoading || experimentsQuery.isLoading) {
    return <PageSkeleton variant="list" />;
  }

  const overview = overviewQuery.data;
  const experiments = experimentsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Experiments</h1>
        <Button size="sm" onClick={() => setNewExperimentOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          New experiment
        </Button>
      </div>
      <NewExperimentDialog open={newExperimentOpen} onOpenChange={setNewExperimentOpen} />
      {overview && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <MetricCard icon={ListTodo} value={overview.experiments.planned} label="Planned Tests" />
          <MetricCard icon={PlayCircle} value={overview.experiments.running} label="Running Tests" />
          <MetricCard icon={FlaskConical} value={overview.experiments.completed} label="Completed Tests" />
        </div>
      )}

      {experiments.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          message="No experiments yet."
          action="New experiment"
          onAction={() => setNewExperimentOpen(true)}
        />
      ) : (
        <div className="border border-border">
          {experiments.map((experiment) => {
            const isConfirming = confirmDeleteId === experiment.id;
            return isConfirming ? (
              <div
                key={experiment.id}
                className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border last:border-b-0 bg-destructive/5"
              >
                <p className="text-sm text-destructive font-medium truncate">
                  Delete this experiment? This cannot be undone.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={deleteMutation.isPending}>
                    Cancel
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(experiment.id)} disabled={deleteMutation.isPending}>
                    {deleteMutation.isPending ? "Deleting…" : "Delete"}
                  </Button>
                </div>
              </div>
            ) : (
              <EntityRow
                key={experiment.id}
                title={experiment.hypothesis}
                subtitle={`${experiment.successMetric.toUpperCase()} target${experiment.targetValue != null ? ` · ${experiment.targetValue}` : ""}`}
                trailing={
                  <div className="flex items-center gap-2">
                    <StatusBadge status={experiment.status} />
                    <button
                      className="text-muted-foreground hover:text-destructive transition-colors p-0.5"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmDeleteId(experiment.id); }}
                      title="Delete experiment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
