import { useTranslation } from "react-i18next";

import { Input } from "@/Views/Components/Ui/input";
import type { ParameterEditorProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterEditorProps";
import { ParameterDraftKeys } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterDraftKeys";

import { ParameterRow } from "./ParameterRow";

export function TextEditor({ model, draft, disabled, describedBy, onDraftChange, onDraftCommit, onDraftCancel }: ParameterEditorProps)
{
  const { t } = useTranslation("editor");

  return (
    <ParameterRow
      model={model}
      control={
        <Input
          aria-describedby={describedBy}
          aria-invalid={describedBy !== undefined}
          aria-label={model.parameter.name}
          className="h-7 min-w-0 px-2 text-xs"
          disabled={disabled}
          placeholder={model.mixed ? t("inspector.mixed") : undefined}
          type="text"
          value={draft}
          onBlur={onDraftCommit}
          onChange={(event) => onDraftChange(event.currentTarget.value)}
          onKeyDown={(event) => ParameterDraftKeys.handle(event, onDraftCancel)}
        />
      }
    />
  );
}
