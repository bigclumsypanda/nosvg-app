import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/Views/Components/Ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { Switch } from "@/Views/Components/Ui/switch";
import { cn } from "@/Views/Lib/Cn/cn";
import type { McpServerToolGroupCardProps } from "@/Views/Models/Chat/Interfaces/McpServerToolGroupCardProps";
import { ENABLED_SWITCH_TONE } from "@/Views/Models/Editor/Inspector/Config/InspectorSwitchTone";

export function McpServerToolGroupCard({ controller, disabled, tools, testId, title, hint, icon: Icon, label }: McpServerToolGroupCardProps)
{
  const { t } = useTranslation("editor");
  const [open, setOpen] = useState(false);
  const enabledCount = tools.filter((tool) => !disabled.has(tool)).length;

  return (
    <Collapsible className="flex flex-col overflow-hidden rounded-lg border bg-background/40" data-testid={testId} open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2 py-2.5 pr-4 pl-2.5">
        <CollapsibleTrigger asChild>
          <button
            aria-label={t("chat.mcp.showGroupTools", { group: title })}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5 text-left transition-colors outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
            type="button"
          >
            <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
            <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{title}</span>
              <span className="truncate text-sm text-muted-foreground">{hint}</span>
            </span>
          </button>
        </CollapsibleTrigger>
        <Badge className="h-5 shrink-0 px-1.5 text-[10px] tabular-nums" variant={enabledCount === 0 ? "outline" : "secondary"}>
          {enabledCount}/{tools.length}
        </Badge>
        <Switch
          aria-label={t("chat.mcp.toggleGroup", { group: title })}
          checked={tools.length > 0 && enabledCount === tools.length}
          className={ENABLED_SWITCH_TONE}
          size="sm"
          disabled={tools.length === 0}
          onCheckedChange={(enabled) => void controller.setToolsEnabled(tools, enabled)}
        />
      </div>
      <CollapsibleContent className="border-t px-4 py-2.5 data-[state=open]:animate-in data-[state=open]:fade-in-0">
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6">
          {tools.map((tool) => {
            const enabled = !disabled.has(tool);
            const switchId = `mcp-tool-${tool}`;

            return (
              <li key={tool} className="flex min-h-10 items-center gap-2.5">
                <Switch
                  id={switchId}
                  aria-label={t("chat.mcp.toggleTool", { tool })}
                  checked={enabled}
                  className={ENABLED_SWITCH_TONE}
                  size="sm"
                  onCheckedChange={(checked) => void controller.setToolsEnabled([tool], checked)}
                />
                <label className={cn("flex min-w-0 cursor-pointer flex-col transition-opacity", !enabled && "opacity-50")} htmlFor={switchId}>
                  <span className="truncate text-sm">{label(tool)}</span>
                  <span className="truncate font-mono text-xs text-muted-foreground">{tool}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
