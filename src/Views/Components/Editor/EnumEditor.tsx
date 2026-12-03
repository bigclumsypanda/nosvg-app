import { useTranslation } from "react-i18next";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { ENUM_RADIO_LIMIT } from "@/Views/Models/Editor/SemanticParameters/Config/EnumRadioLimit";
import type { ParameterEditorProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterEditorProps";

import { ParameterRow } from "./ParameterRow";

export function EnumEditor({ model, disabled, describedBy, onSubmit }: ParameterEditorProps)
{
  const options = model.parameter.constraints?.options ?? [];
  const { t } = useTranslation("editor");
  let value = "";

  if (!model.mixed && typeof model.value === "string") {
    value = model.value;
  }

  if (options.length <= ENUM_RADIO_LIMIT) {
    return (
      <ParameterRow
        model={model}
        control={
          <ToggleGroup
            aria-describedby={describedBy}
            aria-label={model.parameter.name}
            className="w-full flex-wrap"
            disabled={disabled}
            size="sm"
            spacing={0}
            type="single"
            value={value}
            variant="outline"
            onValueChange={(next) => {
              if (next !== "") {
                onSubmit(next);
              }
            }}
          >
            {options.map((option) => (
              <ToggleGroupItem
                key={option}
                aria-label={`${model.parameter.name}: ${option}`}
                className="h-6 min-w-0 flex-1 px-2 text-[11px]"
                title={option}
                value={option}
              >
                <span className="truncate">{option}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />
    );
  }

  return (
    <ParameterRow
      model={model}
      control={
        <Select disabled={disabled} value={value} onValueChange={onSubmit}>
          <SelectTrigger
            aria-describedby={describedBy}
            aria-invalid={describedBy !== undefined}
            aria-label={model.parameter.name}
            className="h-7 w-full min-w-0 px-2 text-xs data-[size=sm]:h-7"
            size="sm"
          >
            <SelectValue placeholder={t("inspector.parametersChooseValue")} />
          </SelectTrigger>
          <SelectContent align="start" className="w-(--radix-select-trigger-width)" position="popper">
            {options.map((option) => (
              <SelectItem key={option} className="text-xs" value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
}
