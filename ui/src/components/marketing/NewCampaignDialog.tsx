import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MARKETING_CAMPAIGN_STATUSES } from "@paperclipai/shared";
import { marketingApi } from "@/api/marketing";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/lib/utils";

interface NewCampaignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewCampaignDialog({ open, onOpenChange }: NewCampaignDialogProps) {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [objective, setObjective] = useState("");
  const [brief, setBrief] = useState("");
  const [status, setStatus] = useState("draft");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusOpen, setStatusOpen] = useState(false);

  const createCampaign = useMutation({
    mutationFn: (data: Parameters<typeof marketingApi.createCampaign>[1]) =>
      marketingApi.createCampaign(selectedCompanyId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.campaigns(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      reset();
      onOpenChange(false);
    },
  });

  function reset() {
    setName("");
    setObjective("");
    setBrief("");
    setStatus("draft");
    setStartDate("");
    setEndDate("");
  }

  function handleSubmit() {
    if (!selectedCompanyId || !name.trim() || !objective.trim()) return;
    createCampaign.mutate({
      name: name.trim(),
      objective: objective.trim(),
      brief: brief.trim() || undefined,
      status: status as "draft" | "planned" | "active" | "paused" | "completed" | "cancelled",
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      channelIds: [],
      segmentIds: [],
      createWorkflow: true,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { reset(); onOpenChange(false); } }}>
      <DialogContent showCloseButton={false} className="p-0 gap-0 sm:max-w-lg" onKeyDown={handleKeyDown}>
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {selectedCompany && (
              <span className="bg-muted px-1.5 py-0.5 rounded text-xs font-medium">
                {selectedCompany.name.slice(0, 3).toUpperCase()}
              </span>
            )}
            <span className="text-muted-foreground/60">&rsaquo;</span>
            <span>New campaign</span>
          </div>
          <Button variant="ghost" size="icon-xs" className="text-muted-foreground"
            onClick={() => { reset(); onOpenChange(false); }}>
            <span className="text-lg leading-none">&times;</span>
          </Button>
        </div>
        <div className="px-4 py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="campaign-name">Name</Label>
            <Input id="campaign-name" placeholder="e.g. Q2 Product Launch" value={name}
              onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-objective">Objective</Label>
            <Input id="campaign-objective" placeholder="e.g. Drive signups for new feature"
              value={objective} onChange={(e) => setObjective(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-brief">Brief (optional)</Label>
            <textarea id="campaign-brief"
              className="w-full min-h-[80px] rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Campaign brief..." value={brief} onChange={(e) => setBrief(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Popover open={statusOpen} onOpenChange={setStatusOpen}>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent/50 transition-colors">
                  <StatusBadge status={status} />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-40 p-1" align="start">
                {MARKETING_CAMPAIGN_STATUSES.map((s) => (
                  <button key={s} className={cn("flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded hover:bg-accent/50 capitalize", s === status && "bg-accent")}
                    onClick={() => { setStatus(s); setStatusOpen(false); }}>{s}</button>
                ))}
              </PopoverContent>
            </Popover>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-36" />
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-36" />
          </div>
        </div>
        <div className="flex justify-end px-4 py-2.5 border-t border-border">
          <Button size="sm" disabled={!name.trim() || !objective.trim() || createCampaign.isPending} onClick={handleSubmit}>
            {createCampaign.isPending ? "Creating…" : "Create campaign"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
