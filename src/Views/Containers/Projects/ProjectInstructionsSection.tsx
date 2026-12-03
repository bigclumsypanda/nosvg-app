import { ScrollText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { ProjectInstructionsValidator } from "@/Application/Projects/AgentResources/ProjectInstructionsValidator";
import { MAX_PROJECT_INSTRUCTIONS_LENGTH } from "@/Application/Projects/Config/AgentResourceConfig";
import type { ProjectAgentResourcesService } from "@/Application/Projects/Interfaces/ProjectAgentResourcesService";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { Switch } from "@/Views/Components/Ui/switch";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";

interface ProjectInstructionsSectionProps
{
  readonly service: ProjectAgentResourcesService;
  readonly projectId: string;
  readonly onNotice: (message: string | null) => void;
  readonly onError: (message: string | null) => void;
}

interface SavedInstructions
{
  readonly markdown: string;
  readonly enabled: boolean;
}

export function ProjectInstructionsSection({
  service,
  projectId,
  onNotice,
  onError,
}: ProjectInstructionsSectionProps)
{
  const { t } = useTranslation();
  const [markdown, setMarkdown] = useState("");
  const [saved, setSaved] = useState<SavedInstructions>({ markdown: "", enabled: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const issue = ProjectInstructionsValidator.validate(markdown);
  const dirty = markdown !== saved.markdown;

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);

    try {
      const instructions = await service.loadInstructions(projectId);
      setMarkdown(instructions.markdown);
      setSaved({ markdown: instructions.markdown, enabled: instructions.enabled });
      onError(null);
    } catch {
      onError(t("project:instructions.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [onError, projectId, service, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const persist = async (next: SavedInstructions, notice: string | null): Promise<SavedInstructions | null> => {
    setSaving(true);

    try {
      const result = await service.saveInstructions({ projectId, markdown: next.markdown, enabled: next.enabled });
      setSaved({ markdown: result.markdown, enabled: result.enabled });
      onNotice(notice);
      onError(null);

      return result;
    } catch {
      onError(t("project:instructions.saveFailed"));

      return null;
    } finally {
      setSaving(false);
    }
  };

  const save = async (): Promise<void> => {
    if (issue !== null) {
      return;
    }

    const submitted = markdown;
    const result = await persist({ markdown: submitted, enabled: saved.enabled }, t("project:instructions.saved"));

    if (result === null) {
      return;
    }

    setMarkdown((current) => (current === submitted ? result.markdown : current));
  };

  const toggle = (enabled: boolean): void => {
    void persist({ markdown: saved.markdown, enabled }, null);
  };

  return (
    <PageSection
      icon={ScrollText}
      description={t("project:instructions.description")}
      testId="project-instructions-section"
      title={t("project:instructions.title")}
      actions={
        <Switch
          aria-label={t("project:instructions.toggle")}
          className={ENABLED_SWITCH_TONE}
          checked={saved.enabled}
          disabled={loading || saving}
          size="sm"
          onCheckedChange={toggle}
        />
      }
    >
      <label className="flex flex-col gap-1 text-xs" htmlFor="project-instructions">
        {t("project:instructions.field")}
        <Textarea
          id="project-instructions"
          aria-describedby="project-instructions-description"
          aria-invalid={issue !== null || undefined}
          className="min-h-28 resize-y px-2 py-1.5 font-mono text-xs md:text-xs"
          disabled={loading}
          maxLength={MAX_PROJECT_INSTRUCTIONS_LENGTH + 256}
          placeholder={t("project:instructions.placeholder")}
          value={markdown}
          onChange={(event) => {
            setMarkdown(event.target.value);
            onError(null);
          }}
        />
      </label>
      <p className="text-sm text-muted-foreground" id="project-instructions-description">
        {t("project:instructions.hint")}
      </p>
      {issue !== null && (
        <p className="text-xs text-destructive" role="alert">
          {t(`project:skillIssues.${issue.code}`)}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">
          {saved.enabled ? t("project:instructions.enabled") : t("project:instructions.disabled")}
        </span>
        <Button
          className="h-7 px-2 text-xs"
          data-testid="instructions-save"
          disabled={loading || saving || issue !== null || !dirty}
          size="sm"
          type="button"
          onClick={() => void save()}
        >
          {saving ? t("project:instructions.saving") : t("project:instructions.save")}
        </Button>
      </div>
    </PageSection>
  );
}
