import { useEffect, useMemo, useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import type { MarketingContentAsset } from "@paperclipai/shared";
import { marketingApi } from "@/api/marketing";
import { EmptyState } from "@/components/EmptyState";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { NewContentAssetDialog } from "@/components/marketing/NewContentAssetDialog";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function isoDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isToday(d: Date) {
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function statusDotColor(status: string) {
  switch (status) {
    case "approved":
      return "bg-green-500";
    case "published":
      return "bg-emerald-700 dark:bg-emerald-500";
    case "scheduled":
      return "bg-blue-500";
    case "draft":
      return "bg-yellow-500";
    case "in_review":
      return "bg-violet-500";
    default:
      return "bg-muted-foreground";
  }
}

const CHANNEL_TOOL_MAP: Record<string, string> = {
  x: "twitter_x",
  twitter: "twitter_x",
  linkedin: "linkedin",
  reddit: "reddit",
  youtube: "youtube",
  instagram: "instagram",
  tiktok: "tiktok",
  pinterest: "pinterest",
};

function resolveToolId(
  asset: MarketingContentAsset,
  channels: Array<{ id: string; name: string; type: string }>,
): string | null {
  if (asset.channelId) {
    const ch = channels.find((c) => c.id === asset.channelId);
    if (ch) return CHANNEL_TOOL_MAP[ch.type] ?? null;
  }
  const title = asset.title.toLowerCase();
  const summary = (asset.summary ?? "").toLowerCase();
  const combined = `${title} ${summary}`;
  if (combined.includes("twitter") || combined.includes("/x ") || title.startsWith("x:")) return "twitter_x";
  if (combined.includes("linkedin")) return "linkedin";
  if (combined.includes("reddit")) return "reddit";
  return null;
}

function ContentAssetDetail({
  asset: initialAsset,
  onClose,
  onDelete,
  isDeleting,
  onAssetUpdated,
}: {
  asset: MarketingContentAsset;
  onClose: () => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
  onAssetUpdated: (a: MarketingContentAsset) => void;
}) {
  const { selectedCompanyId } = useCompany();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(initialAsset.summary ?? "");
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState(false);

  const asset = initialAsset;
  const isSocial = asset.contentType === "social_post";
  const charCount = editText.length;
  const canApprove = asset.status === "in_review" || asset.status === "draft" || asset.status === "planned" || asset.status === "scheduled";
  const canPublish = asset.status === "approved";

  const channelsQuery = useQuery({
    queryKey: queryKeys.marketing.channels(selectedCompanyId!),
    queryFn: () => marketingApi.channels(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const toolId = resolveToolId(asset, channelsQuery.data ?? []);
  const isTwitter = toolId === "twitter_x";
  const charLimit = isTwitter ? 280 : null;
  const overLimit = charLimit !== null && charCount > charLimit;

  const invalidateAll = useCallback(() => {
    if (!selectedCompanyId) return;
    queryClient.invalidateQueries({ queryKey: queryKeys.marketing.calendar(selectedCompanyId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.marketing.contentAssets(selectedCompanyId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId) });
  }, [queryClient, selectedCompanyId]);

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      marketingApi.updateContentAsset(asset.id, data),
    onSuccess: (updated) => {
      onAssetUpdated(updated);
      invalidateAll();
      setEditing(false);
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCompanyId || !toolId) throw new Error("Cannot determine publishing tool");
      const text = asset.summary ?? "";
      await marketingApi.executeTool(selectedCompanyId, toolId, {
        input: { text },
        campaignId: asset.campaignId,
        contentAssetId: asset.id,
      });
      const updated = await marketingApi.updateContentAsset(asset.id, {
        status: "published",
        publishedAt: new Date().toISOString(),
      });
      return updated;
    },
    onSuccess: (updated) => {
      setPublishSuccess(true);
      setPublishError(null);
      onAssetUpdated(updated);
      invalidateAll();
    },
    onError: (err) => {
      setPublishError(err instanceof Error ? err.message : "Publish failed");
    },
  });

  const handleSaveText = () => {
    if (overLimit) return;
    updateMutation.mutate({ summary: editText });
  };

  const handleApprove = () => {
    updateMutation.mutate({ status: "approved" });
  };

  const handlePublishNow = () => {
    setPublishError(null);
    publishMutation.mutate();
  };

  const busy = updateMutation.isPending || publishMutation.isPending;

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent showCloseButton={false} className="p-0 gap-0 sm:max-w-lg max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
          <span className="text-sm font-medium truncate pr-2">{asset.title}</span>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
              title="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon-xs" className="text-muted-foreground" onClick={onClose}>
              <span className="text-lg leading-none">&times;</span>
            </Button>
          </div>
        </div>

        {/* Delete confirmation */}
        {confirmDelete && (
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-destructive/5 shrink-0">
            <p className="text-sm text-destructive font-medium">Delete this content asset?</p>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="destructive" size="sm" onClick={() => onDelete(asset.id)} disabled={isDeleting}>
                {isDeleting ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        )}

        {/* Scrollable body */}
        <div className="px-4 py-4 space-y-3 overflow-y-auto min-h-0">
          {/* Status + type row */}
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge status={asset.status} />
            <span className="text-xs text-muted-foreground capitalize">
              {asset.contentType.replace(/_/g, " ")}
            </span>
            {isSocial && charLimit !== null && (
              <span className={`text-xs ${(asset.summary?.length ?? 0) > charLimit ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                {asset.summary?.length ?? 0}/{charLimit}
              </span>
            )}
          </div>

          {/* Schedule / published info */}
          {asset.scheduledFor && (
            <div className="text-sm">
              <span className="text-muted-foreground">Scheduled: </span>
              {formatDateTime(asset.scheduledFor)}
            </div>
          )}
          {asset.publishedAt && (
            <div className="text-sm">
              <span className="text-muted-foreground">Published: </span>
              {formatDateTime(asset.publishedAt)}
            </div>
          )}

          {/* Editable text */}
          {editing ? (
            <div className="space-y-2">
              <textarea
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-y min-h-[80px] focus:outline-none focus:ring-1 focus:ring-ring"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                disabled={busy}
              />
              {isSocial && charLimit !== null && (
                <div className="flex justify-end">
                  <span className={`text-xs ${overLimit ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                    {charCount}/{charLimit}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={handleSaveText} disabled={busy || overLimit}>
                  {updateMutation.isPending ? "Saving…" : "Save"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setEditText(asset.summary ?? ""); }} disabled={busy}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-border bg-card p-3 group relative">
              {asset.summary ? (
                <p className="text-sm whitespace-pre-wrap break-words pr-6">{asset.summary}</p>
              ) : (
                <p className="text-sm text-muted-foreground italic">No content yet</p>
              )}
              {asset.status !== "published" && (
                <button
                  type="button"
                  onClick={() => { setEditText(asset.summary ?? ""); setEditing(true); }}
                  className="absolute top-2 right-2 p-1 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground transition-colors opacity-0 group-hover:opacity-100"
                  title="Edit text"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* External URL */}
          {asset.externalUrl && (
            <a
              href={asset.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline break-all"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              {asset.externalUrl}
            </a>
          )}

          {/* Error / success banners */}
          {updateMutation.isError && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
              {updateMutation.error instanceof Error ? updateMutation.error.message : "Update failed"}
            </div>
          )}
          {publishError && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
              {publishError}
            </div>
          )}
          {publishSuccess && (
            <div className="rounded-md bg-green-500/10 border border-green-500/20 px-3 py-2 text-sm text-green-700 dark:text-green-400">
              Published successfully!
            </div>
          )}
        </div>

        {/* Footer action bar */}
        {asset.status !== "published" && (
          <div className="flex items-center gap-2 px-4 py-3 border-t border-border shrink-0 bg-muted/30">
            {canApprove && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleApprove}
                disabled={busy}
                className="text-green-700 border-green-600/30 hover:bg-green-500/10 hover:text-green-800 dark:text-green-400 dark:hover:text-green-300"
              >
                <Check className="h-3.5 w-3.5 mr-1.5" />
                {updateMutation.isPending ? "Approving…" : "Approve"}
              </Button>
            )}
            {canPublish && toolId && (
              <Button
                size="sm"
                onClick={handlePublishNow}
                disabled={busy || overLimit}
              >
                <Send className="h-3.5 w-3.5 mr-1.5" />
                {publishMutation.isPending ? "Publishing…" : "Publish now"}
              </Button>
            )}
            {canPublish && !toolId && (
              <span className="text-xs text-muted-foreground">
                No publishing channel detected — assign a channel or use tool execute manually.
              </span>
            )}
            {!canApprove && !canPublish && (
              <span className="text-xs text-muted-foreground">
                {asset.status === "approved" ? "Ready to publish" : `Status: ${asset.status}`}
              </span>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CalendarDayCell({
  date,
  isCurrentMonth,
  assets,
  onAssetClick,
}: {
  date: Date;
  isCurrentMonth: boolean;
  assets: MarketingContentAsset[];
  onAssetClick: (a: MarketingContentAsset) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const today = isToday(date);
  const overflow = assets.length > 3;
  const visible = expanded ? assets : assets.slice(0, 3);

  return (
    <div
      className={`min-h-[100px] border-b border-r border-border p-1.5 relative ${
        isCurrentMonth ? "bg-background" : "bg-muted/30"
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span
          className={`text-xs font-medium leading-none ${
            today
              ? "bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center"
              : isCurrentMonth
                ? "text-foreground"
                : "text-muted-foreground/50"
          }`}
        >
          {date.getDate()}
        </span>
      </div>
      <div className="space-y-0.5">
        {visible.map((asset) => (
          <button
            key={asset.id}
            type="button"
            onClick={() => onAssetClick(asset)}
            className="w-full text-left rounded px-1 py-0.5 text-[11px] leading-tight truncate hover:bg-accent/50 transition-colors flex items-center gap-1 group"
          >
            <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${statusDotColor(asset.status)}`} />
            <span className="truncate text-foreground group-hover:text-accent-foreground">
              {asset.title}
            </span>
          </button>
        ))}
        {overflow && !expanded && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-[10px] text-primary hover:text-primary/80 hover:underline px-1 cursor-pointer"
          >
            +{assets.length - 3} more
          </button>
        )}
        {overflow && expanded && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="text-[10px] text-primary hover:text-primary/80 hover:underline px-1 cursor-pointer"
          >
            show less
          </button>
        )}
      </div>
    </div>
  );
}

function UnscheduledSidebar({
  assets,
  onAssetClick,
}: {
  assets: MarketingContentAsset[];
  onAssetClick: (a: MarketingContentAsset) => void;
}) {
  if (assets.length === 0) return null;
  return (
    <div className="border border-border rounded-lg p-3 space-y-2">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        Unscheduled ({assets.length})
      </h3>
      <div className="space-y-1 max-h-[200px] overflow-y-auto">
        {assets.map((asset) => (
          <button
            key={asset.id}
            type="button"
            onClick={() => onAssetClick(asset)}
            className="w-full text-left rounded-md px-2 py-1.5 text-xs hover:bg-accent/50 transition-colors flex items-center gap-2"
          >
            <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${statusDotColor(asset.status)}`} />
            <span className="truncate text-foreground">{asset.title}</span>
            <span className="ml-auto text-muted-foreground capitalize shrink-0">
              {asset.contentType.replace(/_/g, " ")}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ContentCalendar() {
  const [newContentOpen, setNewContentOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<MarketingContentAsset | null>(null);
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "Content Calendar" }]);
  }, [setBreadcrumbs]);

  const calendarQuery = useQuery({
    queryKey: queryKeys.marketing.calendar(selectedCompanyId!),
    queryFn: () => marketingApi.calendar(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const deleteAssetMutation = useMutation({
    mutationFn: (assetId: string) => marketingApi.deleteContentAsset(assetId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.calendar(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.contentAssets(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.overview(selectedCompanyId!) });
      setSelectedAsset(null);
    },
  });

  const { assetsByDate, unscheduled } = useMemo(() => {
    const map = new Map<string, MarketingContentAsset[]>();
    const noDate: MarketingContentAsset[] = [];
    for (const asset of calendarQuery.data ?? []) {
      if (!asset.scheduledFor) {
        noDate.push(asset);
        continue;
      }
      const key = isoDateKey(new Date(asset.scheduledFor));
      const arr = map.get(key) ?? [];
      arr.push(asset);
      map.set(key, arr);
    }
    return { assetsByDate: map, unscheduled: noDate };
  }, [calendarQuery.data]);

  const calendarGrid = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    let startDow = firstDay.getDay();
    if (startDow === 0) startDow = 7; // Mon=1 .. Sun=7
    const prefixDays = startDow - 1;
    const totalDays = daysInMonth(year, month);

    const cells: Array<{ date: Date; isCurrentMonth: boolean }> = [];

    for (let i = prefixDays; i > 0; i--) {
      cells.push({ date: new Date(year, month, 1 - i), isCurrentMonth: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ date: new Date(year, month, d), isCurrentMonth: true });
    }
    const remaining = 7 - (cells.length % 7);
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        cells.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
      }
    }

    return cells;
  }, [currentMonth]);

  const prevMonth = () => setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () => setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const goToday = () => setCurrentMonth(startOfMonth(new Date()));

  if (!selectedCompanyId) {
    return <EmptyState icon={CalendarDays} message="Select a company to view the content calendar." />;
  }

  if (calendarQuery.isLoading) {
    return <PageSkeleton variant="list" />;
  }

  const totalAssets = (calendarQuery.data ?? []).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Content Calendar</h1>
        <Button size="sm" onClick={() => setNewContentOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          New content
        </Button>
      </div>

      <NewContentAssetDialog open={newContentOpen} onOpenChange={setNewContentOpen} />
      {selectedAsset && (
        <ContentAssetDetail
          asset={selectedAsset}
          onClose={() => setSelectedAsset(null)}
          onDelete={(id) => deleteAssetMutation.mutate(id)}
          isDeleting={deleteAssetMutation.isPending}
          onAssetUpdated={(updated) => setSelectedAsset(updated)}
        />
      )}

      {totalAssets === 0 ? (
        <EmptyState
          icon={CalendarDays}
          message="No content scheduled yet."
          action="New content"
          onAction={() => setNewContentOpen(true)}
        />
      ) : (
        <>
          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon-xs" onClick={prevMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon-xs" onClick={nextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <h2 className="text-sm font-semibold ml-1">
                {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
              </h2>
            </div>
            <Button variant="ghost" size="sm" className="text-xs" onClick={goToday}>
              Today
            </Button>
          </div>

          {/* Calendar grid */}
          <div className="border-t border-l border-border rounded-lg overflow-hidden">
            {/* Header row */}
            <div className="grid grid-cols-7">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="border-b border-r border-border bg-muted/50 px-2 py-1.5 text-xs font-medium text-muted-foreground text-center"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {calendarGrid.map((cell) => {
                const key = isoDateKey(cell.date);
                return (
                  <CalendarDayCell
                    key={key}
                    date={cell.date}
                    isCurrentMonth={cell.isCurrentMonth}
                    assets={assetsByDate.get(key) ?? []}
                    onAssetClick={setSelectedAsset}
                  />
                );
              })}
            </div>
          </div>

          {/* Unscheduled sidebar */}
          <UnscheduledSidebar assets={unscheduled} onAssetClick={setSelectedAsset} />
        </>
      )}
    </div>
  );
}
