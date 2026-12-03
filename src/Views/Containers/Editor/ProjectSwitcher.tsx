import { Check, FolderOpen, FolderPlus, FolderX, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { HomeDocument } from "@/Application/Home/Interfaces/HomeDocument";
import type { HomeIndexSnapshot } from "@/Application/Home/Interfaces/HomeIndexSnapshot";
import { HomePathResolver } from "@/Application/Home/Models/HomePathResolver";
import { Button } from "@/Views/Components/Ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/Views/Components/Ui/dropdown-menu";
import { cn } from "@/Views/Lib/Cn/cn";
import { SECTION_HEADING_TEXT } from "@/Views/Models/Editor/Inspector/Config/SectionHeadingText";
import { PROJECT_SWITCHER_RECENT_LIMIT } from "@/Views/Models/Editor/ProjectSwitcher/Config/ProjectSwitcherLimits";
import type { ProjectSwitcherProps } from "@/Views/Models/Editor/ProjectSwitcher/Interfaces/ProjectSwitcherProps";

export function ProjectSwitcher({ service, onProjectFileOpened, onOpenProjectSettings, onCloseProject }: ProjectSwitcherProps)
{
  const { t } = useTranslation(["editor", "home"]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snapshot, setSnapshot] = useState<HomeIndexSnapshot>(service.index.snapshot);
  const currentPath = service.projectFiles.canonicalPath();
  const currentName = service.projectFiles.current()?.name ?? t("editor:toolbar.project");

  useEffect(() => {
    setSnapshot(service.index.snapshot);

    return service.index.subscribe(() => setSnapshot(service.index.snapshot));
  }, [service]);

  const recents = snapshot.recents
    .filter((document) => document.filePath !== currentPath)
    .slice(0, PROJECT_SWITCHER_RECENT_LIMIT);

  const run = (action: () => Promise<void>): void => {
    if (busy) {
      return;
    }

    setBusy(true);
    setOpen(false);

    void action()
      .catch((error: unknown) => console.warn("[nosvg] project switch failed:", error))
      .finally(() => setBusy(false));
  };

  const openRecent = (document: HomeDocument): void =>
    run(async () => {
      onProjectFileOpened(await service.openProjectFile(document.filePath));
    });

  const openViaPicker = (): void =>
    run(async () => {
      const picked = await service.pickAndOpenProjectFile();

      if (picked !== null) {
        onProjectFileOpened(picked);
      }
    });

  const createProject = (): void =>
    run(async () => {
      onProjectFileOpened(await service.createProjectFile(t("home:untitledProject")));
    });

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={t("editor:toolbar.switchProject", { name: currentName })}
          data-command="switch-project"
          disabled={busy}
          size="sm"
          title={currentPath ?? currentName}
          variant="ghost"
        >
          <FolderOpen aria-hidden="true" data-icon="inline-start" />
          <span className="hidden max-w-32 truncate xl:inline">{currentName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuItem onSelect={createProject}>
          <FolderPlus aria-hidden="true" />
          {t("home:newProject")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={openViaPicker}>
          <FolderOpen aria-hidden="true" />
          {t("home:openProject")}
        </DropdownMenuItem>
        <DropdownMenuItem data-testid="project-switcher-close" onSelect={onCloseProject}>
          <FolderX aria-hidden="true" />
          {t("editor:toolbar.closeProject")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className={cn("text-[11px]", SECTION_HEADING_TEXT)}>
          {t("editor:toolbar.openProjectGroup")}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={onOpenProjectSettings}>
          <Check aria-hidden="true" />
          <ProjectRow name={currentName} path={currentPath} />
        </DropdownMenuItem>
        {recents.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className={cn("text-[11px]", SECTION_HEADING_TEXT)}>
              {t("editor:toolbar.recentProjectsGroup")}
            </DropdownMenuLabel>
            {recents.map((document) => (
              <DropdownMenuItem key={document.id} className="pl-8" onSelect={() => openRecent(document)}>
                <ProjectRow name={document.title} path={document.filePath} />
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onOpenProjectSettings}>
          <Settings2 aria-hidden="true" />
          {t("editor:toolbar.projectSettings")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProjectRow({ name, path }: { readonly name: string; readonly path: string | null })
{
  const { t } = useTranslation("editor");

  return (
    <span className="flex min-w-0 flex-col" title={path ?? undefined}>
      <span className="truncate">{name}</span>
      <span className="truncate text-xs text-muted-foreground">
        {path === null ? t("toolbar.projectUnsaved") : HomePathResolver.parentDirectory(path)}
      </span>
    </span>
  );
}
