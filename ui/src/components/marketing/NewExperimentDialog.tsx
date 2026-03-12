import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MARKETING_EXPERIMENT_STATUSES, MARKETING_METRIC_TYPES } from "@paperclipai/shared";
import { marketingApi } from "@/api/marketing";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/lib/utils";

const metricTypeLabels: Record<string, string> = {
  impressions: "Impressions",
  clicks: "Clicks",
  sessions: "Sessions",
  signups: "Signups",
  mqls: "MQLs",
  sqls: "SQLs",
  conversions: "Conversions",
  revenue: "Revenue",
  ctr: "CTR",
  cvr: "CVR",
  cac: "CAC",
};

interface NewExperimentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewExperimentDialog({ open, onOpenChange }: NewExperimentDialogProps) {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const queryClient = useQueryClient();
  const [hypothesis, setHypothesis] = useState("");
  const [successMetric, setSuccessMetric] = useState("conversions");
  const [targetValue, setTargetValue] = useState("");
  const [summary, setSummary] = useState("");
  const [status, setStatus] = useState("draft");
  const [successMetricOpen, setSuccessMetricOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  const createExperiment = useMutation({
    mutationFn: (data: Parameters<typeof marketingApi.createExperiment>[1]) =>
      marketingApi.createExperiment(selectedCompanyId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.experiments(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      reset();
      onOpenChange(false);
    },
  });

  function reset() {
    setHypothesis("");
    setSuccessMetric("conversions");
    setTargetValue("");
    setSummary("");
    setStatus("draft");
  }

  function handleSubmit() {
    if (!selectedCompanyId || !hypothesis.trim()) return;
    createExperiment.mutate({
      hypothesis: hypothesis.trim(),
      successMetric: successMetric as Parameters<typeof marketingApi.createExperiment>[1]["successMetric"],
      targetValue: targetValue ? parseFloat(targetValue) : undefined,
      summary: summary.trim() || undefined,
      status: status as "draft" | "planned" | "running" | "paused" | "won" | "lost" | "inconclusive" | "completed" | "cancelled",
    });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onOpenChange(false);
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="p-0 gap-0 sm:max-w-lg"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {selectedCompany && (
              <span className="bg-muted px-1.5 py-0.5 rounded text-xs font-medium">
                {selectedCompany.name.slice(0, 3).toUpperCase()}
              </span>
            )}
            <span className="text-muted-foreground/60">&rsaquo;</span>
            <span>New experiment</span>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground"
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            <span className="text-lg leading-none">&times;</span>
          </Button>
        </div>

        <div className="px-4 py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="exp-hypothesis">Hypothesis</Label>
            <Input
              id="exp-hypothesis"
              placeholder="e.g. Changing CTA color will increase conversions"
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="exp-summary">Summary (optional)</Label>
            <Input
              id="exp-summary"
              placeholder="Brief description"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Popover open={successMetricOpen} onOpenChange={setSuccessMetricOpen}>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent/50 transition-colors">
                  Success: {metricTypeLabels[successMetric] ?? successMetric}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-1" align="start">
                {MARKETING_METRIC_TYPES.map((t) => (
                  <button
                    key={t}
                    className={cn(
                      "flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded hover:bg-accent/50",
                      t === successMetric && "bg-accent"
                    )}
                    onClick={() => {
                      setSuccessMetric(t);
                      setSuccessMetricOpen(false);
                    }}
                  >
                    {metricTypeLabels[t] ?? t}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
            <div>
              <Input
                type="number"
                step="any"
                placeholder="Target value"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-28"
              />
            </div>
            <Popover open={statusOpen} onOpenChange={setStatusOpen}>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent/50 transition-colors">
                  <StatusBadge status={status} />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-40 p-1" align="start">
                {MARKETING_EXPERIMENT_STATUSES.map((s) => (
                  <button
                    key={s}
                    className={cn(
                      "flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded hover:bg-accent/50 capitalize",
                      s === status && "bg-accent"
                    )}
                    onClick={() => {
                      setStatus(s);
                      setStatusOpen(false);
                    }}
                  >
                    {s.replace("_", " ")}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="flex justify-end px-4 py-2.5 border-t border-border">
          <Button
            size="sm"
            disabled={!hypothesis.trim() || createExperiment.isPending}
            onClick={handleSubmit}
          >
            {createExperiment.isPending ? "Creating…" : "Create experiment"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
