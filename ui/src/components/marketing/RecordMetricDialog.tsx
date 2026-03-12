import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MARKETING_METRIC_TYPES } from "@paperclipai/shared";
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
  ctr: "CTR (%)",
  cvr: "CVR (%)",
  cac: "CAC ($)",
};

interface RecordMetricDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordMetricDialog({ open, onOpenChange }: RecordMetricDialogProps) {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const queryClient = useQueryClient();
  const [metricType, setMetricType] = useState("sessions");
  const [metricValue, setMetricValue] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [metricTypeOpen, setMetricTypeOpen] = useState(false);

  const createMetric = useMutation({
    mutationFn: (data: Parameters<typeof marketingApi.createMetric>[1]) =>
      marketingApi.createMetric(selectedCompanyId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.metrics(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      reset();
      onOpenChange(false);
    },
  });

  function reset() {
    setMetricType("sessions");
    setMetricValue("");
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    setOccurredAt(d.toISOString().slice(0, 16));
  }

  function handleSubmit() {
    if (!selectedCompanyId || metricValue === "") return;
    const num = parseFloat(metricValue);
    if (Number.isNaN(num)) return;
    createMetric.mutate({
      metricType: metricType as Parameters<typeof marketingApi.createMetric>[1]["metricType"],
      metricValue: num,
      occurredAt: new Date(occurredAt).toISOString(),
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
            <span>Record metric</span>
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
          <div className="flex items-center gap-4">
            <div className="space-y-2 flex-1">
              <Label htmlFor="metric-type">Metric type</Label>
              <Popover open={metricTypeOpen} onOpenChange={setMetricTypeOpen}>
                <PopoverTrigger asChild>
                  <button
                    id="metric-type"
                    className="w-full flex items-center justify-between rounded-md border border-input h-9 px-3 py-1 text-sm hover:bg-accent/50 transition-colors"
                  >
                    {metricTypeLabels[metricType] ?? metricType}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-48 p-1" align="start">
                  {MARKETING_METRIC_TYPES.map((t) => (
                    <button
                      key={t}
                      className={cn(
                        "flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded hover:bg-accent/50",
                        t === metricType && "bg-accent"
                      )}
                      onClick={() => {
                        setMetricType(t);
                        setMetricTypeOpen(false);
                      }}
                    >
                      {metricTypeLabels[t] ?? t}
                    </button>
                  ))}
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2 flex-1">
              <Label htmlFor="metric-value">Value</Label>
              <Input
                id="metric-value"
                type="number"
                step="any"
                placeholder="0"
                value={metricValue}
                onChange={(e) => setMetricValue(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="metric-occurred">Occurred at</Label>
            <Input
              id="metric-occurred"
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="w-full"
            />
          </div>
        </div>

        <div className="flex justify-end px-4 py-2.5 border-t border-border">
          <Button
            size="sm"
            disabled={metricValue === "" || createMetric.isPending}
            onClick={handleSubmit}
          >
            {createMetric.isPending ? "Recording…" : "Record metric"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
