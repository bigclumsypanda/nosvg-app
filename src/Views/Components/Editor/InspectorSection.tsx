import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { SECTION_HEADING_TEXT } from "@/Views/Models/Editor/Inspector/Config/SectionHeadingText";

interface InspectorSectionProps
{
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly testId?: string;
  readonly density?: "compact" | "comfortable";
}

export function InspectorSection({
  title,
  description,
  actions,
  children,
  className,
  testId,
  density = "compact",
}: InspectorSectionProps)
{
  return (
    <section
      className={cn("flex min-w-0 flex-col border-b last:border-b-0", density === "comfortable" ? "gap-3 px-3 py-3.5" : "gap-2 px-2 py-2", className)}
      data-testid={testId}
    >
      <div className="flex min-h-5 min-w-0 items-center gap-1">
        <h3 className={cn("min-w-0 truncate text-[11px]", SECTION_HEADING_TEXT)}>
          {title}
        </h3>
        {description !== undefined && (
          <span
            aria-label={description}
            className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            role="img"
            tabIndex={0}
            title={description}
          >
            <Info aria-hidden="true" className="size-3" />
          </span>
        )}
        {actions !== undefined && <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
