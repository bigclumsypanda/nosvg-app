import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { PROJECT_REFERENCE_LIMITS } from "@/Application/Projects/References/Config/ProjectReferenceLimits";
import type { ProjectReferenceIssue } from "@/Application/Projects/References/Interfaces/ProjectReferenceIssue";
import { DEFAULT_LANGUAGE } from "@/Shared/Language/Config/SupportedLanguages";
import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { Button } from "@/Views/Components/Ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { useObjectUrl } from "@/Views/Hooks/Projects/useObjectUrl";
import { cn } from "@/Views/Lib/Cn/cn";
import { ByteSizeFormatter } from "@/Views/Translations";

import { INSPECTOR_FORM_DENSITY } from "../../../Models/Editor/Inspector/Config/InspectorFormDensity";
import { REFERENCE_FORM_FIELD_ORDER } from "../../../Models/Projects/Config/ReferenceFormFields";
import type { ReferenceDraftState } from "../../../Models/Projects/Types/ReferenceDraftState";
import type { ReferenceFormField } from "../../../Models/Projects/Types/ReferenceFormField";
import { ReferenceImagePicker } from "./ReferenceImagePicker";

interface ReferenceEditorProps
{
  readonly draft: ReferenceDraftState;
  readonly issues: readonly ProjectReferenceIssue[];
  readonly imageError: string | null;
  readonly processing: boolean;
  readonly saving: boolean;
  readonly onChange: (draft: ReferenceDraftState) => void;
  readonly onImageFile: (file: Blob) => void;
  readonly onPasteRequest: () => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}

export function ReferenceEditor(props: ReferenceEditorProps)
{
  const { draft, issues, imageError, processing, saving, onChange, onImageFile, onPasteRequest, onCancel, onSave } = props;
  const { t, i18n } = useTranslation();
  const formRef = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState<ReadonlySet<ReferenceFormField>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;
  const shownImage = draft.image ?? draft.currentImage;
  const previewUrl = useObjectUrl(shownImage?.bytes ?? null, shownImage?.mediaType ?? "image/png");

  const caption = shownImage === null ? null : t("project:references.imageInfo", {
    width: shownImage.width,
    height: shownImage.height,
    size: ByteSizeFormatter.format(shownImage.bytes.byteLength, language),
  });

  const visible = (field: ReferenceFormField): readonly string[] => {
    if (!submitted && !touched.has(field)) {
      return [];
    }

    return issues.filter((issue) => issue.field === field).map((issue) => t(`project:references.issues.${issue.code}`));
  };

  const touch = (field: ReferenceFormField): void => {
    setTouched((current) => current.has(field) ? current : new Set([...current, field]));
  };

  const submit = (): void => {
    setSubmitted(true);
    const invalidField = REFERENCE_FORM_FIELD_ORDER.find((field) => issues.some((issue) => issue.field === field));

    if (invalidField === undefined) {
      onSave();

      return;
    }

    formRef.current?.querySelector<HTMLElement>(`[data-reference-field="${invalidField}"]`)?.focus();
  };

  const nameErrors = visible("name");
  const descriptionErrors = visible("description");
  const imageErrors = imageError === null ? visible("image") : [imageError];

  return (
    <div ref={formRef} className={cn("flex flex-col gap-2.5 rounded-md border bg-muted/30 p-2", INSPECTOR_FORM_DENSITY)} data-testid="reference-editor">
      <Field invalid={imageErrors.length > 0}>
        <FieldLabel>{t("project:references.image")}</FieldLabel>
        <ReferenceImagePicker
          busy={processing}
          caption={caption}
          invalid={imageErrors.length > 0}
          previewUrl={previewUrl}
          onBlur={() => touch("image")}
          onFile={onImageFile}
          onPasteRequest={onPasteRequest}
        />
        {imageErrors.map((message) => <FieldError key={message} className="text-[11px]">{message}</FieldError>)}
      </Field>

      <Field invalid={nameErrors.length > 0}>
        <FieldLabel htmlFor="reference-name">{t("project:references.name")}</FieldLabel>
        <Input
          id="reference-name"
          aria-invalid={nameErrors.length > 0 || undefined}
          data-reference-field="name"
          maxLength={PROJECT_REFERENCE_LIMITS.maxNameLength + 8}
          placeholder={t("project:references.namePlaceholder")}
          value={draft.name}
          onBlur={() => touch("name")}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
        {nameErrors.map((message) => <FieldError key={message} className="text-[11px]">{message}</FieldError>)}
      </Field>

      <Field invalid={descriptionErrors.length > 0}>
        <FieldLabel htmlFor="reference-description">{t("project:references.descriptionField")}</FieldLabel>
        <Textarea
          id="reference-description"
          aria-invalid={descriptionErrors.length > 0 || undefined}
          className="min-h-16 resize-y"
          data-reference-field="description"
          maxLength={PROJECT_REFERENCE_LIMITS.maxDescriptionLength + 64}
          placeholder={t("project:references.descriptionPlaceholder")}
          value={draft.description}
          onBlur={() => touch("description")}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
        <FieldDescription>{t("project:references.descriptionHint")}</FieldDescription>
        {descriptionErrors.map((message) => <FieldError key={message} className="text-[11px]">{message}</FieldError>)}
      </Field>

      <div className="flex justify-end gap-1">
        <Button className="h-7 px-2 text-xs" disabled={saving} size="sm" type="button" variant="ghost" onClick={onCancel}>
          {t("project:references.cancel")}
        </Button>
        <Button className="h-7 px-2 text-xs" data-testid="reference-save" disabled={saving || processing} size="sm" type="button" onClick={submit}>
          {saving ? t("project:references.saving") : t("project:references.save")}
        </Button>
      </div>
    </div>
  );
}
