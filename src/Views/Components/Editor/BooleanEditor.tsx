import { useTranslation } from "react-i18next";

import { Switch } from "@/Views/Components/Ui/switch";
import type { ParameterEditorProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterEditorProps";

import { ParameterRow } from "./ParameterRow";

export function BooleanEditor({ model, disabled, describedBy, onSubmit }: ParameterEditorProps)
{
  const { t } = useTranslation("editor");

  return (
    <ParameterRow
      model={model}
      control={
        <Switch
          aria-describedby={describedBy}
          aria-invalid={describedBy !== undefined}
          aria-label={model.parameter.name}
          checked={!model.mixed && model.value === true}
          className="ml-auto"
          disabled={disabled}
          title={model.mixed ? t("inspector.mixed") : undefined}
          onCheckedChange={(checked) => onSubmit(checked)}
        />
      }
    />
  );
}
