import { Plug } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";

export function McpModeToggleButton({ active, onToggle }: { readonly active: boolean; readonly onToggle: () => void })
{
  const { t } = useTranslation("editor");
  const label = active ? t("chat.mcp.exitMode") : t("chat.mcp.enterMode");

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={cn("h-7 w-7 p-0", active && "bg-accent text-accent-foreground")}
      data-testid="chat-mcp-mode-button"
    >
      <Plug aria-hidden="true" className="size-3.5" />
    </Button>
  );
}
