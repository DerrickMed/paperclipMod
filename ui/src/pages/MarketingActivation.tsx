import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { companiesApi } from "../api/companies";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { useCompany } from "../context/CompanyContext";
import { queryKeys } from "../lib/queryKeys";

export function MarketingActivation() {
  const { selectedCompany, selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();
  const [activationKey, setActivationKey] = useState("");
  const activationPeriod = new Date().toISOString().slice(0, 7);
  const companyCreatedPeriod = selectedCompany?.createdAt
    ? new Date(selectedCompany.createdAt).toISOString().slice(0, 7)
    : null;
  const isFirstMonth = companyCreatedPeriod === activationPeriod;

  useEffect(() => {
    setBreadcrumbs([
      { label: selectedCompany?.name ?? "Company", href: "/dashboard" },
      { label: "Activation" },
    ]);
  }, [selectedCompany?.name, setBreadcrumbs]);

  const activateMutation = useMutation({
    mutationFn: (key: string) =>
      companiesApi.update(selectedCompanyId!, { marketingActivationKey: key }),
    onSuccess: async () => {
      setActivationKey("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
    },
  });

  const lockMutation = useMutation({
    mutationFn: () => companiesApi.lockMarketingActivation(selectedCompanyId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
    },
  });

  if (!selectedCompany || !selectedCompanyId) {
    return <div className="text-sm text-muted-foreground">No company selected.</div>;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-muted-foreground" />
        <h1 className="text-lg font-semibold">Marketing Activation</h1>
      </div>

      <div className="space-y-4 rounded-md border border-border px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Activation status</div>
            <p className="text-xs text-muted-foreground">
              {isFirstMonth
                ? "First month: no token required. From month 2, a valid signed token is required each month."
                : "Marketing loops and new heartbeats stay blocked until a valid signed token for the current month is entered."}
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
              selectedCompany.marketingActivationStatus === "active"
                ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300"
                : "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
            }`}
          >
            {selectedCompany.marketingActivationStatus}
          </span>
        </div>

        <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Activation Inputs
          </div>
          <div className="space-y-1 text-sm">
            <div>
              <span className="text-muted-foreground">Company ID:</span>{" "}
              <span className="font-mono text-xs">{selectedCompany.id}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Verification key:</span>{" "}
              <span className="font-mono text-xs">PAPERCLIP_MARKETING_ACTIVATION_PUBLIC_KEY</span>
            </div>
            <div>
              <span className="text-muted-foreground">Current period:</span>{" "}
              <span className="font-mono text-xs">{activationPeriod}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-muted-foreground">Activation key</label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              className="w-full rounded-md border border-border bg-transparent px-2.5 py-1.5 text-sm font-mono outline-none"
              type="text"
              value={activationKey}
              onChange={(e) => setActivationKey(e.target.value)}
              placeholder="MKT1.YYYY-MM.SIGNATURE"
            />
            {isFirstMonth && selectedCompany.marketingActivationStatus === "locked" && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => activateMutation.mutate("")}
                disabled={activateMutation.isPending}
              >
                {activateMutation.isPending ? "Activating..." : "Activate (first month free)"}
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => activateMutation.mutate(activationKey)}
              disabled={activateMutation.isPending || activationKey.trim().length === 0}
            >
              {activateMutation.isPending && activationKey ? "Activating..." : "Activate with token"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            A new signed token is required each month. Generate tokens using your external signing tool for this company ID and UTC period.
          </p>
        </div>

        {(activateMutation.isError || lockMutation.isError) && (
          <p className="text-xs text-destructive">
            {activateMutation.error instanceof Error
              ? activateMutation.error.message
              : lockMutation.error instanceof Error
                ? lockMutation.error.message
                : "Activation update failed"}
          </p>
        )}

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => lockMutation.mutate()}
            disabled={lockMutation.isPending || selectedCompany.marketingActivationStatus === "locked"}
          >
            <Lock className="mr-1 h-4 w-4" />
            {lockMutation.isPending ? "Locking..." : "Lock company"}
          </Button>
        </div>
      </div>
    </div>
  );
}
