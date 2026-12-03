import { useTranslation } from "react-i18next";

import { AGENT_FOLLOW_MODES } from "@/Application/Preferences/Config/AgentFollowPreferenceConfig";
import { Button } from "@/Views/Components/Ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/Views/Components/Ui/tooltip";
import { cn } from "@/Views/Lib/Cn/cn";
import { AGENT_FOLLOW_MODE_ICONS } from "@/Views/Models/Chat/Config/AgentFollowModeIcons";
import type { AgentFollowControl } from "@/Views/Models/Chat/Interfaces/AgentFollowControl";

export function AgentFollowModeButton({ mode, onModeChange }: AgentFollowControl)
{
  const { t } = useTranslation("editor");
  const next = AGENT_FOLLOW_MODES[(AGENT_FOLLOW_MODES.indexOf(mode) + 1) % AGENT_FOLLOW_MODES.length] ?? "animated";
  const label = t("chat.follow.label", { mode: t(`chat.follow.modes.${mode}`) });
  const Icon = AGENT_FOLLOW_MODE_ICONS[mode];

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={label}
            onClick={() => onModeChange(next)}
            className={cn("h-7 w-7 p-0", mode === "off" && "text-muted-foreground")}
            data-testid="chat-follow-mode-button"
            data-mode={mode}
          >
            <Icon aria-hidden="true" className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-64">
          <p className="font-medium">{label}</p>
          <p className="opacity-80">{t(`chat.follow.descriptions.${mode}`)}</p>
          <p className="mt-1 opacity-60">{t("chat.follow.next", { mode: t(`chat.follow.modes.${next}`) })}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
