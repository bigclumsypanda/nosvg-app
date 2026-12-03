import { Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { MAX_SKILL_DESCRIPTION_LENGTH, MAX_SKILL_NAME_LENGTH } from "@/Application/Projects/Config/AgentSkillConfig";
import type { ProjectSkillResourceInput } from "@/Application/Projects/Interfaces/ProjectSkillResourceInput";
import type { SkillIssue } from "@/Application/Projects/Interfaces/SkillIssue";
import { Button } from "@/Views/Components/Ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { cn } from "@/Views/Lib/Cn/cn";

import { INSPECTOR_FORM_DENSITY } from "../../Models/Editor/Inspector/Config/InspectorFormDensity";
import type { SkillDraftState } from "../../Models/Projects/Interfaces/SkillDraftState";
import type { SkillValidationState } from "../../Models/Projects/Interfaces/SkillValidationState";
import { SkillDraft } from "../../Models/Projects/SkillDraft";
import { SkillIssueVisibility } from "../../Models/Projects/SkillIssueVisibility";
import type { SkillDraftField } from "../../Models/Projects/Types/SkillDraftField";

interface SkillEditorProps
{
  readonly draft: SkillDraftState;
  readonly issues: readonly SkillIssue[];
  readonly saving: boolean;
  readonly onChange: (draft: SkillDraftState) => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}

export function SkillEditor({ draft, issues, saving, onChange, onCancel, onSave }: SkillEditorProps)
{
  const { t } = useTranslation();
  const formRef = useRef<HTMLDivElement>(null);
  const [validation, setValidation] = useState<SkillValidationState>({ touched: new Set(), submitted: false });
  const nameIssues = SkillIssueVisibility.forField(issues, "name", validation);
  const descriptionIssues = SkillIssueVisibility.forField(issues, "description", validation);
  const bodyIssues = SkillIssueVisibility.forField(issues, "body", validation);
  const resourceIssues = SkillIssueVisibility.forField(issues, "resources", validation);

  const touch = (field: SkillDraftField): void => {
    setValidation((current) => current.touched.has(field) ? current : { ...current, touched: new Set([...current.touched, field]) });
  };

  const submit = (): void => {
    setValidation((current) => ({ ...current, submitted: true }));
    const invalidField = SkillIssueVisibility.firstInvalidField(issues);

    if (invalidField === null) {
      onSave();

      return;
    }

    formRef.current?.querySelector<HTMLElement>(`[data-skill-field="${invalidField}"]`)?.focus();
  };

  const updateResource = (draftId: string, patch: Partial<ProjectSkillResourceInput>): void => {
    onChange({
      ...draft,
      resources: draft.resources.map((resource) => (resource.draftId === draftId ? { ...resource, ...patch } : resource)),
    });
  };

  return (
    <div ref={formRef} className={cn("flex flex-col gap-2.5 rounded-md border bg-muted/30 p-2", INSPECTOR_FORM_DENSITY)} data-testid="skill-editor">
      <Field invalid={nameIssues.length > 0}>
        <FieldLabel htmlFor="skill-name">{t("project:skills.name")}</FieldLabel>
        <Input
          id="skill-name"
          aria-invalid={nameIssues.length > 0 || undefined}
          className="font-mono"
          data-skill-field="name"
          onBlur={() => touch("name")}
          maxLength={MAX_SKILL_NAME_LENGTH + 8}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
        <FieldDescription>{t("project:skills.nameDescription")}</FieldDescription>
        <SkillFieldIssues field="name" issues={nameIssues} />
      </Field>

      <Field invalid={descriptionIssues.length > 0}>
        <FieldLabel htmlFor="skill-description">{t("project:skills.descriptionField")}</FieldLabel>
        <Textarea
          id="skill-description"
          aria-invalid={descriptionIssues.length > 0 || undefined}
          className="min-h-16 resize-y"
          data-skill-field="description"
          onBlur={() => touch("description")}
          maxLength={MAX_SKILL_DESCRIPTION_LENGTH + 64}
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
        <FieldDescription>{t("project:skills.descriptionDescription")}</FieldDescription>
        <SkillFieldIssues field="description" issues={descriptionIssues} />
      </Field>

      <Field invalid={bodyIssues.length > 0}>
        <FieldLabel htmlFor="skill-body">{t("project:skills.body")}</FieldLabel>
        <Textarea
          id="skill-body"
          aria-invalid={bodyIssues.length > 0 || undefined}
          className="min-h-32 resize-y font-mono"
          data-skill-field="body"
          onBlur={() => touch("body")}
          value={draft.body}
          onChange={(event) => onChange({ ...draft, body: event.target.value })}
        />
        <FieldDescription>{t("project:skills.bodyDescription")}</FieldDescription>
        <SkillFieldIssues field="body" issues={bodyIssues} />
      </Field>

      <div className="flex flex-col gap-1.5" onBlur={() => touch("resources")}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium" title={t("project:skills.resourcesDescription")}>
            {t("project:skills.resources")}
          </span>
          <Button
            className="h-6 gap-1 px-1.5 text-xs"
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => onChange({ ...draft, resources: [...draft.resources, SkillDraft.newResource()] })}
          >
            <Plus aria-hidden="true" className="size-3.5" />
            {t("project:skills.addResource")}
          </Button>
        </div>

        {draft.resources.map((resource) => (
          <div key={resource.draftId} className="flex flex-col gap-1.5 rounded-md border bg-background p-1.5">
            <div className="flex items-center gap-1">
              <Input
                aria-label={t("project:skills.resourcePath")}
                className="font-mono"
                data-skill-field="resources"
                placeholder={t("project:skills.resourcePathPlaceholder")}
                value={resource.path}
                onChange={(event) => updateResource(resource.draftId, { path: event.target.value })}
              />
              <Input
                aria-label={t("project:skills.resourceContentType")}
                className="max-w-28"
                value={resource.contentType}
                onChange={(event) => updateResource(resource.draftId, { contentType: event.target.value })}
              />
              <Button
                aria-label={t("project:skills.removeResource")}
                className="size-7"
                size="icon"
                title={t("project:skills.removeResource")}
                type="button"
                variant="ghost"
                onClick={() => onChange({ ...draft, resources: draft.resources.filter((entry) => entry.draftId !== resource.draftId) })}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
            <Textarea
              aria-label={t("project:skills.resourceContent")}
              className="min-h-16 resize-y font-mono"
              value={resource.content}
              onChange={(event) => updateResource(resource.draftId, { content: event.target.value })}
            />
          </div>
        ))}
        <SkillFieldIssues field="resources" issues={resourceIssues} />
      </div>

      <div className="flex justify-end gap-1">
        <Button className="h-7 px-2 text-xs" disabled={saving} size="sm" type="button" variant="ghost" onClick={onCancel}>
          {t("project:skills.cancel")}
        </Button>
        <Button className="h-7 px-2 text-xs" data-testid="skill-save" disabled={saving} size="sm" type="button" onClick={submit}>
          {saving ? t("project:skills.saving") : t("project:skills.save")}
        </Button>
      </div>
    </div>
  );
}

function SkillFieldIssues({ field, issues }: { readonly field: SkillDraftField; readonly issues: readonly SkillIssue[] })
{
  const { t } = useTranslation();

  if (issues.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-0.5" data-testid={`skill-issues-${field}`}>
      {issues.map((issue) => {
        if (issue.severity === "error") {
          return <FieldError key={issue.code} className="text-[11px]">{t(SkillDraft.issueKey(issue))}</FieldError>;
        }

        return <p key={issue.code} className="text-[11px] text-muted-foreground">{t(SkillDraft.issueKey(issue))}</p>;
      })}
    </div>
  );
}
