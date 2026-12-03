import { useTranslation } from "react-i18next";

import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import type { McpServerToolPreset } from "@/Views/Models/Chat/Interfaces/McpServerToolPreset";
import { MCP_SERVER_TOOL_PRESET_ICONS } from "@/Views/Models/Chat/McpServer/Config/McpServerToolIcons";
import { MCP_SERVER_TOOL_PRESETS } from "@/Views/Models/Chat/McpServer/Config/McpServerToolPresets";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { McpServerToolPresetMatcher } from "@/Views/Models/Chat/McpServer/McpServerToolPresetMatcher";

export function McpServerToolPresetPicker({ controller, active }: { readonly controller: McpServerController; readonly active: McpServerToolPreset | null })
{
  const { t } = useTranslation("editor");

  const apply = (id: string): void => {
    const preset = MCP_SERVER_TOOL_PRESETS.find((candidate) => candidate.id === id);

    if (preset === undefined) {
      return;
    }

    void controller.setDisabledTools(McpServerToolPresetMatcher.disabledBy(preset));
  };

  return (
    <ToggleGroup
      aria-label={t("chat.mcp.presetsLabel")}
      className="grid w-full grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] items-stretch"
      spacing={2}
      type="single"
      value={active?.id ?? ""}
      variant="outline"
      onValueChange={apply}
    >
      {MCP_SERVER_TOOL_PRESETS.map((preset) => {
        const Icon = MCP_SERVER_TOOL_PRESET_ICONS[preset.id];

        return (
          <ToggleGroupItem
            key={preset.id}
            className="h-full w-full flex-col items-start justify-start gap-1 px-3 py-2.5 text-left whitespace-normal transition-colors data-[state=on]:border-primary data-[state=on]:bg-accent"
            data-testid={`mcp-tool-preset-${preset.id}`}
            value={preset.id}
          >
            <span className="flex w-full items-center gap-2 text-xs font-medium">
              <Icon aria-hidden="true" className="size-3.5 shrink-0" />
              {t(`chat.mcp.presets.${preset.id}.title`)}
            </span>
            <span className="flex-1 text-[11px] leading-snug font-normal text-muted-foreground">{t(`chat.mcp.presets.${preset.id}.description`)}</span>
            <span className="text-[10px] font-normal text-muted-foreground tabular-nums">{t("chat.mcp.presetToolCount", { count: preset.tools.length })}</span>
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
