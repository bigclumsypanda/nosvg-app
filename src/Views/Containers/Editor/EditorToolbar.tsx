import { FolderOpen, Redo2, Save, Undo2 } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PersistenceStatus } from "@/Application/Projects/ProjectFiles/Types/PersistenceStatus";
import { SaveAsIcon } from "@/Views/Components/Editor/SaveAsIcon";
import { Button } from "@/Views/Components/Ui/button";
import { AppUpdateIndicator } from "@/Views/Containers/App/AppUpdateIndicator";
import { WindowTitleBar } from "@/Views/Layouts/WindowTitleBar";
import { cn } from "@/Views/Lib/Cn/cn";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";
import { ShortcutFormatter } from "@/Views/Translations";
import type { EditorCommandBus } from "../../Models/Editor/Commands/Interfaces/EditorCommandBus";
import type { EditorCommand } from "../../Models/Editor/Commands/Types/EditorCommand";

export interface EditorToolbarProps
{
  readonly bridge: NativeBridge;
  readonly session: EditorSession;
  readonly commands: EditorCommandBus;
  readonly platform: string;
  readonly activeFrameName?: string;
  readonly activePackName?: string;
  readonly persistenceStatus?: PersistenceStatus;
  readonly missingFiles?: readonly string[];
  readonly projectSwitcher?: ReactNode;
  readonly help?: ReactNode;
  readonly layout?: ReactNode;
}

function statusLabel(status: EditorSession["saveState"]["status"], t: (key: string) => string)
{
  return t(`saveState.${status}`);
}

function ToolbarButton({
  command,
  commands,
  label,
  disabled = false,
  icon,
  shortcut,
  onClick,
  ...triggerProps
}:
  & {
    readonly command: EditorCommand;
    readonly commands: EditorCommandBus;
    readonly label: string;
    readonly disabled?: boolean;
    readonly icon: ReactNode;
    readonly shortcut?: string;
    readonly onClick?: () => void;
  }
  & Omit<
    ComponentProps<typeof Button>,
    "aria-label" | "children" | "disabled" | "onClick" | "size" | "title" | "variant"
  >)
{
  const { t } = useTranslation("editor");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const available = commands.isAvailable(command);
  const effectiveDisabled = disabled || !available;

  const run = (): void => {
    if (pending || effectiveDisabled) {
      return;
    }

    onClick?.();
    setPending(true);
    setError(false);

    void commands
      .execute(command)
      .catch(() => setError(true))
      .finally(() => setPending(false));
  };

  const title = shortcut === undefined ? label : t("toolbar.titleWithShortcut", { label, shortcut });

  return (
    <Button
      {...triggerProps}
      aria-busy={pending}
      aria-label={label}
      data-available={available ? "true" : "false"}
      data-command={command}
      data-command-error={error ? "true" : "false"}
      disabled={effectiveDisabled || pending}
      size="icon"
      title={title}
      variant="ghost"
      onClick={run}
    >
      {icon}
    </Button>
  );
}

export function EditorToolbar({ activeFrameName, activePackName, bridge, session, commands, persistenceStatus, missingFiles = [], platform, projectSwitcher, help, layout }: EditorToolbarProps)
{
  const { t } = useTranslation("editor");
  const { locked } = useEditLock();
  const saveState = session.saveState;
  const persistenceLabel = persistenceStatus === undefined ? null : t(`persistence.${persistenceStatus}`);
  const savedWithoutFiles = persistenceStatus === "saved" && missingFiles.length > 0;
  const displaySaveState = savedWithoutFiles ? "saved-missing-files" : persistenceStatus ?? (session.path === null ? "unsaved" : saveState.status);
  let displayLabel = persistenceLabel ?? (session.path === null ? t("saveState.unsaved") : statusLabel(saveState.status, t));

  if (savedWithoutFiles) {
    displayLabel = t("persistence.savedMissingFiles", { count: missingFiles.length });
  }

  const packTitle = activePackName ?? session.title;
  const isMac = platform === "macos";
  const platformShortcut = (key: string): string => ShortcutFormatter.chordLabel(key);
  let centeredFrameTitle: ReactNode;

  if (activeFrameName !== undefined) {
    centeredFrameTitle = (
      <h1 className="min-w-0 truncate text-sm font-medium" data-testid="editor-toolbar-frame-name" title={activeFrameName}>
        {activeFrameName}
      </h1>
    );
  }

  return (
    <WindowTitleBar
      aria-label={t("toolbar.label")}
      bridge={bridge}
      centerContent={centeredFrameTitle}
      contentClassName="gap-1 pr-2 pl-3"
      platform={platform}
      testId="editor-toolbar"
    >
      <div className={cn("flex shrink-0 items-center gap-1", isMac && "ml-2")}>
        <Button
          aria-label={t("toolbar.home")}
          data-command="home"
          size="icon"
          title={t("toolbar.home")}
          variant="ghost"
          onClick={() => void commands.execute("home")}
        >
          <img
            alt=""
            aria-hidden="true"
            draggable={false}
            height={28}
            width={28}
            src="/logo.png"
            className="size-7 shrink-0 rounded-lg shadow-xs"
          />
        </Button>
        <div className="mx-1 h-6 border-l" />
        {projectSwitcher ?? (
          <Button
            aria-label={session.metadata.project?.name ?? t("toolbar.project")}
            data-command="project"
            size="sm"
            title={session.metadata.project?.name ?? t("toolbar.project")}
            variant="ghost"
            onClick={() => void commands.execute("project")}
          >
            <FolderOpen aria-hidden="true" data-icon="inline-start" />
            <span className="hidden max-w-32 truncate xl:inline">
              {session.metadata.project?.name ?? t("toolbar.project")}
            </span>
          </Button>
        )}
      </div>

      <div className="mx-1 min-w-0 shrink border-l pl-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <span className="min-w-0 truncate text-sm font-medium" data-testid="editor-toolbar-pack-name" title={packTitle}>
            {packTitle}
          </span>
          <span
            aria-live="polite"
            className={cn("shrink-0 text-sm text-muted-foreground", savedWithoutFiles && "text-destructive")}
            data-save-state={displaySaveState}
            {...(savedWithoutFiles ? { title: t("persistence.missingFiles", { names: missingFiles.join(", ") }) } : {})}
          >
            <span aria-hidden="true" className="mr-1 inline-block size-1.5 rounded-full bg-current align-middle" />
            {displayLabel}
          </span>
        </div>
      </div>

      <div className="mx-1 h-6 border-l" />

      <div
        className="flex shrink-0 items-center gap-0.5"
        role="group"
        aria-label={t("toolbar.history")}
      >
        <ToolbarButton
          command="undo"
          commands={commands}
          disabled={locked || !session.canUndo}
          icon={<Undo2 aria-hidden="true" />}
          label={t("toolbar.undo")}
          shortcut={platformShortcut("Z")}
        />
        <ToolbarButton
          command="redo"
          commands={commands}
          disabled={locked || !session.canRedo}
          icon={<Redo2 aria-hidden="true" />}
          label={t("toolbar.redo")}
          shortcut={platformShortcut("Shift+Z")}
        />
        <ToolbarButton
          command="save"
          commands={commands}
          disabled={!session.canSave}
          icon={<Save aria-hidden="true" />}
          label={t("toolbar.save")}
          shortcut={platformShortcut("S")}
        />
        <ToolbarButton
          command="save-as"
          commands={commands}
          icon={<SaveAsIcon />}
          label={t("actions.saveAs")}
          shortcut={platformShortcut("Shift+S")}
        />
      </div>

      <span className="min-w-0 flex-1" />

      <AppUpdateIndicator browser={bridge} className="mr-1" />
      {help}

      {layout !== undefined && (
        <>
          <div className="mx-1 h-6 border-l" />
          {layout}
        </>
      )}
    </WindowTitleBar>
  );
}
