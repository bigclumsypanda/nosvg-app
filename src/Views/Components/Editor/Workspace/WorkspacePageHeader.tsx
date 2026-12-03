import type { WorkspacePageHeaderProps } from "@/Views/Models/Editor/Workspace/Interfaces/WorkspacePageHeaderProps";

export function WorkspacePageHeader({ title, description, icon: Icon, actions }: WorkspacePageHeaderProps)
{
  return (
    <header className="flex flex-wrap items-start gap-4">
      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="size-5" />
      </span>
      <div className="flex min-w-60 flex-1 flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>
      </div>
      {actions !== undefined && <div className="flex shrink-0 flex-wrap items-center gap-2 self-center">{actions}</div>}
    </header>
  );
}
