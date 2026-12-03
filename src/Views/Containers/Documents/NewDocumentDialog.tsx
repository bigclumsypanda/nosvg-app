import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { MIN_DOCUMENT_DIMENSION } from "@/Application/Documents/Config/DocumentWorkflowConfig";
import type { NewDocumentSettings } from "@/Application/Documents/Interfaces/NewDocumentSettings";
import { DocumentDimensionPolicy } from "@/Application/Documents/Workflow/DocumentDimensionPolicy";
import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";

export interface NewDocumentDialogProps
{
  readonly project: EditorProjectContext | null;
  readonly onCancel: () => void;
  readonly onCreate: (settings: NewDocumentSettings) => void;
}

type InvalidField = "width" | "height" | null;
type PresetId = (typeof DOCUMENT_PRESETS)[number]["id"] | "custom";

const DEFAULT_DOCUMENT_DIMENSION = 1024;

const DOCUMENT_PRESETS = [
  { id: "512x512", width: 512, height: 512, translationKey: "square512" },
  {
    id: "1024x1024",
    width: DEFAULT_DOCUMENT_DIMENSION,
    height: DEFAULT_DOCUMENT_DIMENSION,
    translationKey: "square1024",
  },
  { id: "1920x1080", width: 1920, height: 1080, translationKey: "landscape1920" },
  { id: "1080x1080", width: 1080, height: 1080, translationKey: "square1080" },
] as const;

export function NewDocumentDialog({ project, onCancel, onCreate }: NewDocumentDialogProps)
{
  const { t } = useTranslation("home");
  const defaultName = t("newDocument.defaultName");
  const [name, setName] = useState(() => defaultName);
  const [width, setWidth] = useState(String(DEFAULT_DOCUMENT_DIMENSION));
  const [height, setHeight] = useState(String(DEFAULT_DOCUMENT_DIMENSION));
  const [selectedPreset, setSelectedPreset] = useState<PresetId>("1024x1024");
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<InvalidField>(null);

  const clearValidation = (): void => {
    setError(null);
    setInvalidField(null);
  };

  const updateDimension = (field: Exclude<InvalidField, null>, value: string): void => {
    if (field === "width") {
      setWidth(value);
    } else {
      setHeight(value);
    }

    setSelectedPreset("custom");
    clearValidation();
  };

  const selectPreset = (value: string): void => {
    if (value === "custom") {
      setSelectedPreset("custom");
      clearValidation();

      return;
    }

    const preset = DOCUMENT_PRESETS.find((candidate) => candidate.id === value);

    if (preset === undefined) {
      return;
    }

    setSelectedPreset(preset.id);
    setWidth(String(preset.width));
    setHeight(String(preset.height));
    clearValidation();
  };

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const parsedWidth = Number(width);
    const parsedHeight = Number(height);

    if (!DocumentDimensionPolicy.isValidDocumentDimension(parsedWidth)) {
      setError(t("newDocument.validation.width"));
      setInvalidField("width");

      return;
    }

    if (!DocumentDimensionPolicy.isValidDocumentDimension(parsedHeight)) {
      setError(t("newDocument.validation.height"));
      setInvalidField("height");

      return;
    }

    clearValidation();

    onCreate({
      name: name.trim(),
      defaultName,
      width: parsedWidth,
      height: parsedHeight,
      units: "px",
    });
  };

  const errorId = error === null ? undefined : "new-document-error";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <DialogContent className="max-w-lg">
        <form className="flex flex-col gap-5" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("newDocument.title")}</DialogTitle>
            <DialogDescription>
              {project === null ? t("newDocument.standaloneDescription") : t("newDocument.projectDescription", { project: project.name })}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="new-document-name">{t("newDocument.name")}</FieldLabel>
              <Input
                autoFocus
                data-testid="new-document-name"
                id="new-document-name"
                maxLength={256}
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
              />
            </Field>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">{t("newDocument.presets.label")}</legend>
              <ToggleGroup
                aria-label={t("newDocument.presets.label")}
                className="grid w-full grid-cols-2 sm:grid-cols-3"
                type="single"
                value={selectedPreset}
                variant="outline"
                onValueChange={selectPreset}
              >
                {DOCUMENT_PRESETS.map((preset) => (
                  <ToggleGroupItem
                    key={preset.id}
                    className="w-full"
                    data-testid={`new-document-preset-${preset.id}`}
                    value={preset.id}
                  >
                    {t(`newDocument.presets.${preset.translationKey}`)}
                  </ToggleGroupItem>
                ))}
                <ToggleGroupItem
                  className="w-full"
                  data-testid="new-document-preset-custom"
                  value="custom"
                >
                  {t("newDocument.presets.custom")}
                </ToggleGroupItem>
              </ToggleGroup>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <Field invalid={invalidField === "width"}>
                <FieldLabel htmlFor="new-document-width">{t("newDocument.width")}</FieldLabel>
                <div className="relative">
                  <Input
                    aria-describedby={invalidField === "width" ? errorId : undefined}
                    aria-invalid={invalidField === "width"}
                    className="pr-10"
                    id="new-document-width"
                    inputMode="numeric"
                    min={MIN_DOCUMENT_DIMENSION}
                    required
                    step={1}
                    type="number"
                    value={width}
                    onChange={(event) => updateDimension("width", event.currentTarget.value)}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
                  >
                    {t("newDocument.unit")}
                  </span>
                </div>
              </Field>
              <Field invalid={invalidField === "height"}>
                <FieldLabel htmlFor="new-document-height">{t("newDocument.height")}</FieldLabel>
                <div className="relative">
                  <Input
                    aria-describedby={invalidField === "height" ? errorId : undefined}
                    aria-invalid={invalidField === "height"}
                    className="pr-10"
                    id="new-document-height"
                    inputMode="numeric"
                    min={MIN_DOCUMENT_DIMENSION}
                    required
                    step={1}
                    type="number"
                    value={height}
                    onChange={(event) => updateDimension("height", event.currentTarget.value)}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
                  >
                    {t("newDocument.unit")}
                  </span>
                </div>
              </Field>
            </div>
          </FieldGroup>

          {error !== null && (
            <p id="new-document-error" className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onCancel}>
              {t("cancel")}
            </Button>
            <Button data-testid="new-document-submit" type="submit">
              {t("newDocument.create")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
