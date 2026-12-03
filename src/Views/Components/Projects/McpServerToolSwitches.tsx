import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/Views/Components/Ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { Switch } from "@/Views/Components/Ui/switch";
import { cn } from "@/Views/Lib/Cn/cn";
import { ENABLED_SWITCH_TONE } from "@/Views/Models/Editor/Inspector/Config/InspectorSwitchTone";
import type { McpServerToolSwitchesProps } from "@/Views/Models/Projects/Interfaces/McpServerToolSwitchesProps";
import { McpIssueTranslation } from "@/Views/Models/Projects/McpIssueTranslation";

export function McpServerToolSwitches({ serverId, serverName, tools, onToggle }: McpServerToolSwitchesProps)
{
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const availableCount = tools.filter((tool) => tool.registered).length;

  return (
    <Collapsible className="flex flex-col rounded-md border bg-card" data-testid={`mcp-tools-${serverId}`} open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2 py-1.5 pr-3 pl-1.5">
        <CollapsibleTrigger asChild>
          <button
            aria-label={t("project:mcp.tools.show", { name: serverName })}
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            type="button"
          >
            <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
            <span className="truncate text-xs font-medium">{t("project:mcp.tools.title")}</span>
          </button>
        </CollapsibleTrigger>
        <Badge className="h-5 shrink-0 px-1.5 text-[10px] tabular-nums" variant={availableCount === 0 ? "outline" : "secondary"}>
          {availableCount}/{tools.length}
        </Badge>
      </div>
      <CollapsibleContent className="border-t px-3 py-1.5 data-[state=open]:animate-in data-[state=open]:fade-in-0">
        <ul className="flex flex-col">
          {tools.map((tool) => {
            const switchId = `mcp-${serverId}-tool-${tool.name}`;
            const on = tool.enabled && tool.issue === null;

            return (
              <li key={tool.name} className="flex min-h-9 items-center gap-2.5 py-1">
                <Switch
                  id={switchId}
                  aria-label={t("project:mcp.tools.toggle", { tool: tool.name })}
                  checked={on}
                  className={ENABLED_SWITCH_TONE}
                  disabled={tool.issue !== null}
                  size="sm"
                  onCheckedChange={(enabled) => onToggle([tool.name], enabled)}
                />
                <label className={cn("flex min-w-0 flex-1 cursor-pointer flex-col transition-opacity", !on && "opacity-50")} htmlFor={switchId}>
                  <span className="truncate font-mono text-[11px]">{tool.name}</span>
                  {tool.description.length > 0 && <span className="truncate text-[11px] text-muted-foreground" title={tool.description}>{tool.description}</span>}
                  {tool.issue !== null && <span className="text-[11px] text-destructive">{t(McpIssueTranslation.toolKey(tool.issue))}</span>}
                </label>
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
