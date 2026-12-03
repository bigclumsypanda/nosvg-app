import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { AppRail } from "@/Views/Components/App/AppRail";
import { RailPage } from "@/Views/Components/App/RailPage";
import { Tabs, TabsContent } from "@/Views/Components/Ui/tabs";
import { cn } from "@/Views/Lib/Cn/cn";
import { WorkspaceRailMotion } from "@/Views/Models/Editor/Layout/Models/WorkspaceRailMotion";
import { EDITOR_KEEP_MOUNTED_PAGES, EDITOR_WORKSPACE_PAGES, EDITOR_WORKSPACE_TABS } from "@/Views/Models/Editor/Workspace/Config/EditorWorkspaceTabs";
import type { EditorWorkspaceSlot } from "@/Views/Models/Editor/Workspace/Interfaces/EditorWorkspaceSlot";
import { WorkspaceViewAvailability } from "@/Views/Models/Editor/Workspace/Models/WorkspaceViewAvailability";

export interface WorkspaceRailProps
{
  readonly workspace: EditorWorkspaceSlot;
  readonly children: ReactNode;
  readonly className?: string;
  readonly railHidden?: boolean;
  readonly railAnimating?: boolean;
}

export function WorkspaceRail({ workspace, children, className, railHidden = false, railAnimating = false }: WorkspaceRailProps)
{
  const { t } = useTranslation();
  const { pages } = workspace;
  const activeView = WorkspaceViewAvailability.active(workspace.view, pages);
  const contentRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());

  if (activeView !== "canvas" && EDITOR_KEEP_MOUNTED_PAGES.includes(activeView) && !opened.has(activeView)) {
    setOpened(new Set(opened).add(activeView));
  }

  useEffect(() => {
    const active = document.activeElement;
    const focusDropped = active === null || active === document.body || editorRef.current?.contains(active) === true;

    if (activeView === "canvas" || !focusDropped) {
      return;
    }

    contentRef.current?.querySelector<HTMLElement>("[role='tabpanel'][data-state='active']")?.focus({ preventScroll: true });
  }, [activeView]);

  return (
    <Tabs
      className={cn("relative flex-row gap-0", className)}
      orientation="vertical"
      value={activeView}
      onValueChange={(value) => {
        const item = EDITOR_WORKSPACE_TABS.find((candidate) => candidate.value === value);

        if (item !== undefined) {
          workspace.onViewChange(item.value);
        }
      }}
    >
      <AppRail
        className={WorkspaceRailMotion.classes(railHidden, railAnimating)}
        inert={railHidden}
        isDisabled={(view) => !WorkspaceViewAvailability.isAvailable(view, pages)}
        items={EDITOR_WORKSPACE_TABS}
        label={t("editor:workspaceTabs.label")}
        mode={workspace.rail}
        status={workspace.status}
        testId="workspace-rail"
        testIdPrefix="workspace-tab"
      />
      <div ref={contentRef} className="relative min-h-0 min-w-0 flex-1" data-workspace-view={activeView}>
        <TabsContent
          ref={editorRef}
          forceMount
          className="absolute inset-0 flex min-h-0 min-w-0 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-200 data-[state=inactive]:invisible"
          inert={activeView !== "canvas"}
          value="canvas"
        >
          {children}
        </TabsContent>
        <div className="contents" data-testid="editor-workspace">
          {EDITOR_WORKSPACE_PAGES.map((page) => (
            <RailPage key={page} className="absolute inset-0" keepMounted={opened.has(page)} value={page}>
              {pages[page]}
            </RailPage>
          ))}
        </div>
      </div>
    </Tabs>
  );
}
