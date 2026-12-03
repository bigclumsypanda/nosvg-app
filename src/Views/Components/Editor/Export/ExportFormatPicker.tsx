import { useTranslation } from "react-i18next";

import type { AssetExportFormat } from "@/Application/Documents/Types/AssetExportFormat";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { EXPORT_FORMAT_OPTIONS } from "@/Views/Models/Editor/Export/Config/ExportFormatOptions";

export function ExportFormatPicker({ value, onChange }: { readonly value: AssetExportFormat; readonly onChange: (format: AssetExportFormat) => void })
{
  const { t } = useTranslation("editor");

  return (
    <ToggleGroup
      aria-label={t("exportDialog.format")}
      className="grid w-full grid-cols-5 gap-1.5"
      spacing={1}
      type="single"
      value={value}
      variant="outline"
      onValueChange={(next) => {
        const option = EXPORT_FORMAT_OPTIONS.find((candidate) => candidate.format === next);

        if (option !== undefined) {
          onChange(option.format);
        }
      }}
    >
      {EXPORT_FORMAT_OPTIONS.map((option) => (
        <ToggleGroupItem
          key={option.format}
          aria-label={option.label}
          className="flex h-auto min-w-0 flex-col items-start gap-0.5 rounded-md px-2.5 py-2 text-left data-[state=on]:border-primary data-[state=on]:bg-primary/5"
          value={option.format}
        >
          <span className="w-full truncate text-sm font-medium">{option.label}</span>
          <span className="w-full truncate text-[11px] font-normal text-muted-foreground">{t(`exportDialog.formatCaptions.${option.format}`)}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
