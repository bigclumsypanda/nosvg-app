import { ExternalLink } from "lucide-react";

import { Button } from "@/Views/Components/Ui/button";
import type { AboutActionButtonProps } from "@/Views/Models/About/Interfaces/AboutActionButtonProps";

export function AboutActionButton({ icon: Icon, title, description, external = false, testId, onClick }: AboutActionButtonProps)
{
  return (
    <Button
      className="group h-auto w-full justify-start gap-3 rounded-lg p-3 text-left whitespace-normal"
      data-testid={testId}
      type="button"
      variant="outline"
      onClick={onClick}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium">{title}</span>
        <span className="text-xs font-normal text-muted-foreground">{description}</span>
      </span>
      {external && <ExternalLink aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />}
    </Button>
  );
}
