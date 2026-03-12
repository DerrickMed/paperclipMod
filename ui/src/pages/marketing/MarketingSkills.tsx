import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, Plus, Save, Trash2 } from "lucide-react";
import { marketingApi } from "@/api/marketing";
import { EmptyState } from "@/components/EmptyState";
import { MarkdownBody } from "@/components/MarkdownBody";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { useToast } from "@/context/ToastContext";
import { queryKeys } from "@/lib/queryKeys";
import type { AgentSkill, AgentSkillCategory } from "@paperclipai/shared";

const skillCategories: AgentSkillCategory[] = [
  "campaign_strategy",
  "content_creation",
  "data_analysis",
  "distribution",
  "research",
  "seo",
  "custom",
];

function downloadMarkdown(filename: string, body: string) {
  const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename.replace(/^skills\//, "").replace(/\//g, "_");
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function MarketingSkills() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    category: "custom" as AgentSkillCategory,
    body: "# New Skill\n\nDescribe the SOP here.\n",
  });

  useEffect(() => {
    setBreadcrumbs([{ label: "Marketing" }, { label: "Skills" }]);
  }, [setBreadcrumbs]);

  const skillsQuery = useQuery({
    queryKey: queryKeys.marketing.skills(selectedCompanyId!),
    queryFn: () => marketingApi.skills(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const skills = skillsQuery.data ?? [];
  const selectedSkill = useMemo(
    () => skills.find((skill) => skill.id === selectedSkillId) ?? null,
    [skills, selectedSkillId],
  );

  useEffect(() => {
    if (skills.length === 0) {
      setSelectedSkillId(null);
      return;
    }
    if (selectedSkillId && skills.some((skill) => skill.id === selectedSkillId)) return;
    setSelectedSkillId(skills[0]!.id);
  }, [skills, selectedSkillId]);

  useEffect(() => {
    if (isCreating) return;
    if (!selectedSkill) return;
    setForm({
      name: selectedSkill.name,
      slug: selectedSkill.slug,
      description: selectedSkill.description ?? "",
      category: selectedSkill.category,
      body: selectedSkill.body,
    });
  }, [isCreating, selectedSkill]);

  const saveSkill = useMutation({
    mutationFn: async () => {
      if (!selectedCompanyId) throw new Error("No company selected");
      if (isCreating) {
        return marketingApi.createSkill(selectedCompanyId, {
          ...form,
          description: form.description || null,
          source: "custom",
          runtimeHints: null,
          metadata: null,
        });
      }
      if (!selectedSkill) throw new Error("No skill selected");
      return marketingApi.updateSkill(selectedSkill.id, {
        ...form,
        description: form.description || null,
      });
    },
    onSuccess: (skill) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.skills(selectedCompanyId!) });
      if (isCreating) {
        setSelectedSkillId(skill.id);
        setIsCreating(false);
      }
      pushToast({ tone: "success", title: "Skill saved", body: `${skill.name} was updated.` });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Failed to save skill",
        body: error instanceof Error ? error.message : "Unknown error",
      });
    },
  });

  const deleteSkill = useMutation({
    mutationFn: (skillId: string) => marketingApi.deleteSkill(skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.skills(selectedCompanyId!) });
      setSelectedSkillId(null);
      pushToast({ tone: "success", title: "Skill deleted" });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Failed to delete skill",
        body: error instanceof Error ? error.message : "Unknown error",
      });
    },
  });

  const importSkills = useMutation({
    mutationFn: async (files: File[]) => {
      const imported = await Promise.all(
        files.map(async (file) => ({
          name: file.name.replace(/\.md$/i, ""),
          slug: file.name.replace(/\.md$/i, ""),
          body: await file.text(),
          category: "custom" as AgentSkillCategory,
        })),
      );
      return marketingApi.importSkills(selectedCompanyId!, { files: imported });
    },
    onSuccess: (imported) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.marketing.skills(selectedCompanyId!) });
      if (imported[0]) {
        setSelectedSkillId(imported[0].id);
        setIsCreating(false);
      }
      pushToast({
        tone: "success",
        title: "Skills imported",
        body: `${imported.length} markdown skill files were added.`,
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Failed to import skills",
        body: error instanceof Error ? error.message : "Unknown error",
      });
    },
  });

  async function handleExport(skill: AgentSkill | null) {
    if (!selectedCompanyId) return;
    try {
      const result = await marketingApi.exportSkills(selectedCompanyId, {
        skillIds: skill ? [skill.id] : undefined,
      });
      for (const file of result.files) {
        downloadMarkdown(file.filename, file.body);
      }
      pushToast({
        tone: "success",
        title: "Skills exported",
        body: `${result.files.length} markdown files downloaded.`,
      });
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Failed to export skills",
        body: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  if (!selectedCompanyId) {
    return <EmptyState icon={Plus} message="Select a company to manage marketing skills." />;
  }

  if (skillsQuery.isLoading) {
    return <PageSkeleton variant="list" />;
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              setIsCreating(true);
              setSelectedSkillId(null);
              setForm({
                name: "New Marketing Skill",
                slug: "new_marketing_skill",
                description: "",
                category: "custom",
                body: "# New Marketing Skill\n\nDescribe the SOP here.\n",
              });
            }}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Skill
          </Button>
          <Button size="sm" variant="outline" onClick={() => importInputRef.current?.click()}>
            <FileUp className="mr-1.5 h-3.5 w-3.5" />
            Import
          </Button>
          <Button size="sm" variant="outline" onClick={() => void handleExport(null)}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export All
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept=".md,text/markdown"
            multiple
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length > 0) {
                importSkills.mutate(files);
              }
              event.currentTarget.value = "";
            }}
          />
        </div>

        <div className="border border-border rounded-lg overflow-hidden">
          {skills.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground">No marketing skills yet.</div>
          ) : (
            skills.map((skill) => (
              <button
                key={skill.id}
                type="button"
                onClick={() => {
                  setSelectedSkillId(skill.id);
                  setIsCreating(false);
                }}
                className={`w-full border-b border-border last:border-b-0 px-4 py-3 text-left transition-colors ${
                  skill.id === selectedSkillId && !isCreating ? "bg-accent/50" : "hover:bg-accent/30"
                }`}
              >
                <div className="text-sm font-medium">{skill.name}</div>
                <div className="text-xs text-muted-foreground">{skill.category.replace(/_/g, " ")}</div>
              </button>
            ))
          )}
        </div>
      </section>

      <section className="space-y-4">
        <div className="rounded-lg border border-border bg-card p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{isCreating ? "New Skill" : selectedSkill?.name ?? "Select a skill"}</h2>
              <p className="text-sm text-muted-foreground">
                Store reusable markdown SOPs in MarketingOs and assign them to marketing agents.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!isCreating && selectedSkill ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => void handleExport(selectedSkill)}>
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Export
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => deleteSkill.mutate(selectedSkill.id)}
                    disabled={deleteSkill.isPending || selectedSkill.source === "built_in"}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Button>
                </>
              ) : null}
              <Button size="sm" onClick={() => saveSkill.mutate()} disabled={saveSkill.isPending}>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                {saveSkill.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Name</label>
              <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Slug</label>
              <Input value={form.slug} onChange={(event) => setForm((prev) => ({ ...prev, slug: event.target.value }))} />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Category</label>
              <Select value={form.category} onValueChange={(v) => setForm((prev) => ({ ...prev, category: v as AgentSkillCategory }))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {skillCategories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Description</label>
              <Input
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Markdown SOP</label>
            <Textarea
              value={form.body}
              onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
              className="min-h-[280px] font-mono text-xs"
            />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <h3 className="text-sm font-semibold">Preview</h3>
          <MarkdownBody>{form.body}</MarkdownBody>
        </div>
      </section>
    </div>
  );
}
