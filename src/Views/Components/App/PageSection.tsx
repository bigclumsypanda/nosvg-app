import { cn } from "@/Views/Lib/Cn/cn";
import type { PageSectionProps } from "@/Views/Models/App/Interfaces/PageSectionProps";

export function PageSection({ title, description, icon: Icon, actions, children, testId, className }: PageSectionProps)
{
  return (
    <section className={cn("flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground shadow-xs", className)} data-testid={testId}>
      <header className="flex min-w-0 flex-wrap items-start gap-3 px-5 pt-4 pb-3">
        {Icon !== undefined && (
          <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/80">
            <Icon className="size-4" />
          </span>
        )}
        <div className="flex min-w-48 flex-1 flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {description !== undefined && <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions !== undefined && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children !== undefined && <div className="flex min-w-0 flex-col gap-3 px-5 pb-5">{children}</div>}
    </section>
  );
}
