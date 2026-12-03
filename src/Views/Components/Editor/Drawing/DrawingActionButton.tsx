import type { ComponentType } from "react";

import { Button } from "@/Views/Components/Ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/Views/Components/Ui/tooltip";
import { cn } from "@/Views/Lib/Cn/cn";

export type DrawingActionButtonProps = {
  readonly icon: ComponentType<{ readonly "aria-hidden": "true"; readonly className?: string }>;
  readonly label: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly destructive?: boolean;
  readonly onClick: () => void;
};

export function DrawingActionButton({ icon: Icon, label, shortcut, disabled = false, destructive = false, onClick }: DrawingActionButtonProps)
{
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex min-w-0 flex-1">
          <Button
            aria-keyshortcuts={shortcut}
            aria-label={label}
            className={cn("h-7 w-full min-w-0 rounded-md px-0 hover:bg-accent pointer-coarse:h-10", destructive && "text-destructive hover:bg-destructive/10 hover:text-destructive")}
            disabled={disabled}
            type="button"
            variant="ghost"
            onClick={onClick}
          >
            <Icon aria-hidden="true" className="size-3.5" />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2" side="bottom">
        {label}
        {shortcut !== undefined && <kbd className="rounded-sm bg-background/20 px-1 font-sans text-[10px]">{shortcut}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}
