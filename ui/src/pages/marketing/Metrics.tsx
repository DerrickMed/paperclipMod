import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, MousePointerClick, TrendingUp, UserPlus, Plus } from "lucide-react";
import { marketingApi } from "@/api/marketing";
import { EmptyState } from "@/components/EmptyState";
import { EntityRow } from "@/components/EntityRow";
import { MetricCard } from "@/components/MetricCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { RecordMetricDialog } from "@/components/marketing/RecordMetricDialog";

function formatMetricValue(metricType: string, value: number) {
  if (metricType === "ctr" || metricType === "cvr") return `${value.toFixed(2)}%`;
  if (metricType === "revenue" || metricType === "cac") return `$${value.toFixed(2)}`;
  return value.toFixed(2).replace(/\.00$/, "");
}

export function MarketingMetrics() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const [recordMetricOpen, setRecordMetricOpen] = useState(false);

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "Metrics" }]);
  }, [setBreadcrumbs]);

  const overviewQuery = useQuery({
    queryKey: queryKeys.marketing.overview(selectedCompanyId!),
    queryFn: () => marketingApi.overview(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const metricsQuery = useQuery({
    queryKey: queryKeys.marketing.metrics(selectedCompanyId!),
    queryFn: () => marketingApi.metrics(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  if (!selectedCompanyId) {
    return <EmptyState icon={BarChart3} message="Select a company to view marketing metrics." />;
  }

  if (overviewQuery.isLoading || metricsQuery.isLoading) {
    return <PageSkeleton variant="dashboard" />;
  }

  const overview = overviewQuery.data;
  const metrics = metricsQuery.data ?? [];

  if (!overview) {
    return <EmptyState icon={BarChart3} message="Marketing metrics are not available yet." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Metrics</h1>
        <Button size="sm" onClick={() => setRecordMetricOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Record metric
        </Button>
      </div>
      <RecordMetricDialog open={recordMetricOpen} onOpenChange={setRecordMetricOpen} />
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <MetricCard icon={TrendingUp} value={formatMetricValue("sessions", overview.metrics.sessions ?? 0)} label="Sessions" />
        <MetricCard icon={UserPlus} value={formatMetricValue("signups", overview.metrics.signups ?? 0)} label="Signups" />
        <MetricCard icon={MousePointerClick} value={formatMetricValue("ctr", overview.metrics.ctr ?? 0)} label="CTR" />
        <MetricCard icon={BarChart3} value={formatMetricValue("cvr", overview.metrics.cvr ?? 0)} label="CVR" />
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Recent Insights</h2>
        {overview.recentInsights.length === 0 ? (
          <div className="rounded-md border border-border px-4 py-6 text-sm text-muted-foreground">
            No insights recorded yet.
          </div>
        ) : (
          <div className="border border-border">
            {overview.recentInsights.map((insight) => (
              <EntityRow
                key={insight.id}
                title={insight.title}
                subtitle={insight.summary}
                trailing={<StatusBadge status={insight.type} />}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Recent Metric Events</h2>
        {metrics.length === 0 ? (
          <div className="rounded-md border border-border px-4 py-6 text-sm text-muted-foreground flex flex-col items-center gap-3">
            No metric events ingested yet.
            <Button size="sm" variant="outline" onClick={() => setRecordMetricOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Record metric
            </Button>
          </div>
        ) : (
          <div className="border border-border">
            {metrics.slice(0, 30).map((metric) => (
              <EntityRow
                key={metric.id}
                title={metric.metricType.toUpperCase()}
                subtitle={formatDateTime(metric.occurredAt)}
                trailing={<span className="text-xs text-muted-foreground">{formatMetricValue(metric.metricType, metric.metricValue)}</span>}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
