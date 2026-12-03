import { Activity } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ProjectAgentResourceDiagnostics } from "@/Application/Projects/Interfaces/ProjectAgentResourceDiagnostics";
import type { ProjectAgentResourcesService } from "@/Application/Projects/Interfaces/ProjectAgentResourcesService";
import { PageSection } from "@/Views/Components/App/PageSection";
import { RefreshIcon } from "@/Views/Components/Editor/RefreshIcon";
import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";
import { REFRESH_BUSY_BUTTON_CLASS } from "@/Views/Models/Editor/Inspector/Config/RefreshBusyButton";

interface ProjectDiagnosticsSectionProps
{
  readonly service: ProjectAgentResourcesService;
  readonly projectId: string;
}

export function ProjectDiagnosticsSection({ service, projectId }: ProjectDiagnosticsSectionProps)
{
  const { t } = useTranslation();
  const [diagnostics, setDiagnostics] = useState<ProjectAgentResourceDiagnostics | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);

    try {
      setDiagnostics(await service.diagnostics(projectId));
    } catch {
      setDiagnostics(null);
    } finally {
      setLoading(false);
    }
  }, [projectId, service]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const yesNo = (value: boolean): string => t(value ? "project:diagnostics.yes" : "project:diagnostics.no");

  return (
    <PageSection
      icon={Activity}
      description={t("project:diagnostics.description")}
      testId="project-diagnostics-section"
      title={t("project:diagnostics.title")}
      actions={
        <Button
          aria-label={t("project:diagnostics.refresh")}
          className={cn("size-6", loading && REFRESH_BUSY_BUTTON_CLASS)}
          disabled={loading}
          size="icon"
          title={t("project:diagnostics.refresh")}
          type="button"
          variant="ghost"
          onClick={() => void refresh()}
        >
          <RefreshIcon spinning={loading} />
        </Button>
      }
    >
      {loading && diagnostics === null && <p className="text-xs text-muted-foreground">{t("project:diagnostics.loading")}</p>}

      {diagnostics !== null && (
        <dl className="flex flex-col text-xs" data-testid="diagnostics-summary">
          <DiagnosticRow label={t("project:diagnostics.instructionsConfigured")} value={yesNo(diagnostics.instructionsConfigured)} />
          <DiagnosticRow label={t("project:diagnostics.instructionsEnabled")} value={yesNo(diagnostics.instructionsEnabled)} />
          <DiagnosticRow label={t("project:diagnostics.instructionsLength")} value={String(diagnostics.instructionsLength)} />
          <DiagnosticRow
            label={t("project:diagnostics.skills")}
            value={t("project:diagnostics.skillsValue", { enabled: diagnostics.enabledSkillCount, total: diagnostics.skillCount })}
          />
          <DiagnosticRow label={t("project:diagnostics.skillTools")} value={yesNo(diagnostics.skillToolsAvailable)} />
          <DiagnosticRow
            label={t("project:diagnostics.invalidSkills")}
            value={diagnostics.invalidSkills.length === 0 ? t("project:diagnostics.none") : diagnostics.invalidSkills
              .map((entry) => `${entry.name} (${entry.issues.map((issue) => t(`project:skillIssues.${issue.code}`)).join("; ")})`)
              .join(", ")}
          />
        </dl>
      )}
    </PageSection>
  );
}

function DiagnosticRow({ label, value }: { readonly label: string; readonly value: string })
{
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-dashed py-1.5 last:border-b-0">
      <dt className="min-w-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
    </div>
  );
}
