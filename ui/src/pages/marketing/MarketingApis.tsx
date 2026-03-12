import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, Pencil, Plug, Plus, Trash2 } from "lucide-react";
import {
  marketingApi,
  type MarketingApiStatus,
  type CreateCustomApiDefinition,
  type UpdateCustomApiDefinition,
} from "@/api/marketing";
import { secretsApi } from "@/api/secrets";
import { EmptyState } from "@/components/EmptyState";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { useToast } from "@/context/ToastContext";
import { queryKeys } from "@/lib/queryKeys";

export function MarketingApis() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [addSecretFor, setAddSecretFor] = useState<{
    apiId: string;
    secretName: string;
  } | null>(null);
  const [secretValue, setSecretValue] = useState("");
  const [bulkSecrets, setBulkSecrets] = useState<{
    apiId: string;
    apiLabel: string;
    secrets: { name: string; value: string }[];
  } | null>(null);
  const [customApiDialog, setCustomApiDialog] = useState<
    | { mode: "create" }
    | { mode: "edit"; id: string; name: string; label: string; description: string; requiredSecretNames: string; baseUrl: string }
    | null
  >(null);
  const [customApiForm, setCustomApiForm] = useState({
    name: "",
    label: "",
    description: "",
    requiredSecretNames: "" as string,
    baseUrl: "",
  });

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "API Management" }]);
  }, [setBreadcrumbs]);

  const apisQuery = useQuery({
    queryKey: queryKeys.marketing.apis(selectedCompanyId!),
    queryFn: () => marketingApi.apis(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const createCustomApi = useMutation({
    mutationFn: () => {
      if (!selectedCompanyId) throw new Error("No company");
      const names = customApiForm.requiredSecretNames
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (names.length === 0) throw new Error("Add at least one required secret name");
      return marketingApi.createCustomApi(selectedCompanyId, {
        name: customApiForm.name.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"),
        label: customApiForm.label.trim(),
        description: customApiForm.description.trim() || null,
        requiredSecretNames: names,
        baseUrl: customApiForm.baseUrl.trim() || null,
      });
    },
    onSuccess: () => {
      if (!selectedCompanyId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.apis(selectedCompanyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.customApis(selectedCompanyId) });
      setCustomApiDialog(null);
      setCustomApiForm({ name: "", label: "", description: "", requiredSecretNames: "", baseUrl: "" });
      pushToast({ tone: "success", title: "Custom API added", body: "Add secrets to enable it." });
    },
    onError: (err) => {
      pushToast({ tone: "error", title: "Failed to add", body: err instanceof Error ? err.message : "Unknown error" });
    },
  });

  const updateCustomApi = useMutation({
    mutationFn: ({ id }: { id: string }) => {
      if (!selectedCompanyId) throw new Error("No company");
      const names = customApiForm.requiredSecretNames
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (names.length === 0) throw new Error("Add at least one required secret name");
      return marketingApi.updateCustomApi(selectedCompanyId, id, {
        label: customApiForm.label.trim(),
        description: customApiForm.description.trim() || null,
        requiredSecretNames: names,
        baseUrl: customApiForm.baseUrl.trim() || null,
      });
    },
    onSuccess: () => {
      if (!selectedCompanyId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.apis(selectedCompanyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.customApis(selectedCompanyId) });
      setCustomApiDialog(null);
      pushToast({ tone: "success", title: "Custom API updated" });
    },
    onError: (err) => {
      pushToast({ tone: "error", title: "Failed to update", body: err instanceof Error ? err.message : "Unknown error" });
    },
  });

  const deleteCustomApi = useMutation({
    mutationFn: (id: string) => {
      if (!selectedCompanyId) throw new Error("No company");
      return marketingApi.deleteCustomApi(selectedCompanyId, id);
    },
    onSuccess: () => {
      if (!selectedCompanyId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.apis(selectedCompanyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.customApis(selectedCompanyId) });
      pushToast({ tone: "success", title: "Custom API removed" });
    },
    onError: (err) => {
      pushToast({ tone: "error", title: "Failed to delete", body: err instanceof Error ? err.message : "Unknown error" });
    },
  });

  const createSecret = useMutation({
    mutationFn: async () => {
      if (!selectedCompanyId || !addSecretFor) throw new Error("Missing context");
      const existingApi = apis.find((a) => a.api.id === addSecretFor.apiId);
      const existingSecretId = existingApi?.secretIds?.[addSecretFor.secretName];
      if (existingSecretId) {
        return secretsApi.rotate(existingSecretId, { value: secretValue });
      }
      return secretsApi.create(selectedCompanyId, {
        name: addSecretFor.secretName,
        value: secretValue,
        description: `API key for ${addSecretFor.apiId}`,
      });
    },
    onSuccess: () => {
      if (!selectedCompanyId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.apis(selectedCompanyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.secrets.list(selectedCompanyId) });
      setAddSecretFor(null);
      setSecretValue("");
      pushToast({ tone: "success", title: "Secret saved", body: "API key was saved." });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Failed to save secret",
        body: err instanceof Error ? err.message : "Unknown error",
      });
    },
  });

  const apis = apisQuery.data ?? [];
  const configuredCount = apis.filter((a) => a.configured).length;

  if (!selectedCompanyId) {
    return (
      <div className="text-sm text-muted-foreground">Select a company to manage APIs.</div>
    );
  }

  if (apisQuery.isLoading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">API Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure external APIs so agents can use Reddit, YouTube, Google Search, and custom
            sites. Add secrets for each API below.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCustomApiDialog({ mode: "create" });
              setCustomApiForm({ name: "", label: "", description: "", requiredSecretNames: "", baseUrl: "" });
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add custom API
          </Button>
          <span className="text-sm text-muted-foreground">
            {configuredCount} of {apis.length} configured
          </span>
        </div>
      </div>

      {apis.length === 0 ? (
        <EmptyState
          icon={Plug}
          message="Marketing API registry is empty."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {apis.map((item: MarketingApiStatus) => (
            <ApiCard
              key={item.api.id}
              item={item}
              onAddSecret={(secretName) =>
                setAddSecretFor({ apiId: item.api.id, secretName })
              }
              onEdit={
                item.api.isCustom
                  ? () => {
                      const id = item.api.id.replace(/^custom:/, "");
                      const def = apis.find((a) => a.api.id === item.api.id);
                      if (!def) return;
                      setCustomApiDialog({
                        mode: "edit",
                        id,
                        name: item.api.id,
                        label: item.api.label,
                        description: item.api.description,
                        requiredSecretNames: item.api.requiredSecretNames.join(", "),
                        baseUrl: item.api.baseUrl ?? "",
                      });
                      setCustomApiForm({
                        name: "",
                        label: item.api.label,
                        description: item.api.description,
                        requiredSecretNames: item.api.requiredSecretNames.join(", "),
                        baseUrl: item.api.baseUrl ?? "",
                      });
                    }
                  : undefined
              }
              onDelete={
                item.api.isCustom
                  ? () => {
                      if (!window.confirm(`Remove "${item.api.label}"?`)) return;
                      deleteCustomApi.mutate(item.api.id.replace(/^custom:/, ""));
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}

      <Dialog
        open={!!customApiDialog}
        onOpenChange={(open) => !open && setCustomApiDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {customApiDialog?.mode === "create" ? "Add custom API" : "Edit custom API"}
            </DialogTitle>
            <DialogDescription>
              Add a custom API (your site, third-party service). Specify required secret names; agents
              will use them when calling the API. Use <code className="rounded bg-muted px-1 text-xs">{"{{SECRET_NAME}}"}</code> in
              headers to inject secrets.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Name (slug)</label>
              <Input
                placeholder="my_blog"
                value={customApiForm.name}
                onChange={(e) => setCustomApiForm((p) => ({ ...p, name: e.target.value }))}
                disabled={customApiDialog?.mode === "edit"}
                className="font-mono"
              />
              <p className="mt-0.5 text-xs text-muted-foreground">
                Lowercase, numbers, underscores only
              </p>
            </div>
            <div>
              <label className="text-sm font-medium">Label</label>
              <Input
                placeholder="My Blog CMS"
                value={customApiForm.label}
                onChange={(e) => setCustomApiForm((p) => ({ ...p, label: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                placeholder="Post articles to our blog"
                value={customApiForm.description}
                onChange={(e) => setCustomApiForm((p) => ({ ...p, description: e.target.value }))}
                rows={2}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Required secrets (comma-separated)</label>
              <Input
                placeholder="API_KEY, BASE_URL"
                value={customApiForm.requiredSecretNames}
                onChange={(e) =>
                  setCustomApiForm((p) => ({ ...p, requiredSecretNames: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="text-sm font-medium">Base URL (optional)</label>
              <Input
                type="url"
                placeholder="https://api.example.com"
                value={customApiForm.baseUrl}
                onChange={(e) => setCustomApiForm((p) => ({ ...p, baseUrl: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCustomApiDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (customApiDialog?.mode === "create") {
                  createCustomApi.mutate();
                } else if (customApiDialog?.mode === "edit") {
                  updateCustomApi.mutate({ id: customApiDialog.id });
                }
              }}
              disabled={
                !customApiForm.label.trim() ||
                !customApiForm.requiredSecretNames.trim() ||
                (customApiDialog?.mode === "create" && !customApiForm.name.trim()) ||
                createCustomApi.isPending ||
                updateCustomApi.isPending
              }
            >
              {customApiDialog?.mode === "create"
                ? createCustomApi.isPending
                  ? "Creating..."
                  : "Create"
                : updateCustomApi.isPending
                  ? "Saving..."
                  : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!addSecretFor} onOpenChange={(open) => !open && setAddSecretFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add secret</DialogTitle>
            <DialogDescription>
              {addSecretFor && (
                <>
                  Add <code className="rounded bg-muted px-1 text-xs">{addSecretFor.secretName}</code>{" "}
                  for {addSecretFor.apiId}. The value will be stored encrypted.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium">Value</label>
            <Input
              type="password"
              placeholder="API key or token"
              value={secretValue}
              onChange={(e) => setSecretValue(e.target.value)}
              autoComplete="off"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSecretFor(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => createSecret.mutate()}
              disabled={!secretValue.trim() || createSecret.isPending}
            >
              {createSecret.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ApiCard({
  item,
  onAddSecret,
  onEdit,
  onDelete,
}: {
  item: MarketingApiStatus;
  onAddSecret: (secretName: string) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const { api, configured, missingSecrets } = item;

  return (
    <div
      className={`rounded-lg border px-4 py-3 ${
        configured ? "border-border bg-card" : "border-border/80 bg-muted/20"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{api.label}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{api.description}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {configured ? (
            <span className="flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
              <Check className="h-3 w-3" />
              Ready
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Not configured</span>
          )}
          {onEdit && (
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 text-destructive hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="text-xs font-medium text-muted-foreground">Required secrets</div>
        {api.requiredSecretNames.map((name) => {
          const isMissing = missingSecrets.includes(name);
          return (
            <div key={name} className="flex items-center justify-between gap-2">
              <code className="text-xs font-mono text-muted-foreground">{name}</code>
              {isMissing ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 text-xs"
                  onClick={() => onAddSecret(name)}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  Add
                </Button>
              ) : (
                <div className="flex items-center gap-1">
                  <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-500" />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-xs text-muted-foreground"
                    onClick={() => onAddSecret(name)}
                  >
                    Replace
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {(api.docsUrl || api.baseUrl) && (
        <a
          href={api.docsUrl ?? api.baseUrl ?? "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ExternalLink className="h-3 w-3" />
          {api.docsUrl ? "API docs" : "Base URL"}
        </a>
      )}
    </div>
  );
}
