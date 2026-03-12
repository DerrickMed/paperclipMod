import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MARKETING_CONTENT_TYPES, MARKETING_CONTENT_STATUSES } from "@paperclipai/shared";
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

const contentTypeLabels: Record<string, string> = {
  blog_post: "Blog post",
  social_post: "Social post",
  newsletter: "Newsletter",
  landing_page: "Landing page",
  seo_refresh: "SEO refresh",
};

interface NewContentAssetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewContentAssetDialog({ open, onOpenChange }: NewContentAssetDialogProps) {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [contentType, setContentType] = useState("blog_post");
  const [status, setStatus] = useState("draft");
  const [scheduledFor, setScheduledFor] = useState("");
  const [contentTypeOpen, setContentTypeOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  const createContentAsset = useMutation({
    mutationFn: (data: Parameters<typeof marketingApi.createContentAsset>[1]) =>
      marketingApi.createContentAsset(selectedCompanyId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.contentAssets(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.calendar(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      reset();
      onOpenChange(false);
    },
  });

  function reset() {
    setTitle("");
    setSummary("");
    setContentType("blog_post");
    setStatus("draft");
    setScheduledFor("");
  }

  function handleSubmit() {
    if (!selectedCompanyId || !title.trim()) return;
    const payload: Parameters<typeof marketingApi.createContentAsset>[1] = {
      title: title.trim(),
      contentType: contentType as "blog_post" | "social_post" | "newsletter" | "landing_page" | "seo_refresh",
      status: status as "draft" | "in_review" | "approved" | "scheduled" | "published" | "failed" | "archived",
      summary: summary.trim() || undefined,
    };
    if (scheduledFor) {
      payload.scheduledFor = new Date(scheduledFor).toISOString();
    }
    createContentAsset.mutate(payload);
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
            <span>New content</span>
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
            <Label htmlFor="content-title">Title</Label>
            <Input
              id="content-title"
              placeholder="e.g. March product update blog"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="content-summary">Summary (optional)</Label>
            <Input
              id="content-summary"
              placeholder="Brief description"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Popover open={contentTypeOpen} onOpenChange={setContentTypeOpen}>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent/50 transition-colors">
                  {contentTypeLabels[contentType] ?? contentType}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-44 p-1" align="start">
                {MARKETING_CONTENT_TYPES.map((t) => (
                  <button
                    key={t}
                    className={cn(
                      "flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded hover:bg-accent/50",
                      t === contentType && "bg-accent"
                    )}
                    onClick={() => {
                      setContentType(t);
                      setContentTypeOpen(false);
                    }}
                  >
                    {contentTypeLabels[t] ?? t.replace("_", " ")}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
            <Popover open={statusOpen} onOpenChange={setStatusOpen}>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent/50 transition-colors">
                  <StatusBadge status={status} />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-40 p-1" align="start">
                {MARKETING_CONTENT_STATUSES.map((s) => (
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
            <div>
              <Input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-48"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end px-4 py-2.5 border-t border-border">
          <Button
            size="sm"
            disabled={!title.trim() || createContentAsset.isPending}
            onClick={handleSubmit}
          >
            {createContentAsset.isPending ? "Creating…" : "Create content"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
