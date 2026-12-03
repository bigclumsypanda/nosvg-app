import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";

interface InspectorIconButtonProps extends Omit<ComponentProps<typeof Button>, "children" | "size" | "variant">
{
  readonly label: string;
  readonly children: ReactNode;
}

export function InspectorIconButton({ label, children, className, type = "button", ...props }: InspectorIconButtonProps)
{
  return (
    <Button
      aria-label={label}
      className={cn("size-6 text-muted-foreground hover:text-foreground [&_svg:not([class*='size-'])]:size-3.5", className)}
      size="icon"
      title={label}
      type={type}
      variant="ghost"
      {...props}
    >
      {children}
    </Button>
  );
}
