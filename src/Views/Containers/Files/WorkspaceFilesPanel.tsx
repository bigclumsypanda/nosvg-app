import { AtSign, Download, FolderOpen, ImagePlus, MessageSquare, Pencil, Plus, Spline, Trash2, Upload } from "lucide-react";
import { type ClipboardEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type MouseEvent, useCallback, useEffect, useMemo, useState, useSyncExternalStore, type WheelEvent } from "react";
import { useTranslation } from "react-i18next";

import { FILES_TILE_SIZE } from "@/Application/Preferences/Config/FilesPagePreferenceConfig";
import type { WorkspaceFileAddResult } from "@/Application/Projects/Files/Interfaces/WorkspaceFileAddResult";
import { WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";
import { WorkspacePageHeader } from "@/Views/Components/Editor/Workspace/WorkspacePageHeader";
import { Button, buttonVariants } from "@/Views/Components/Ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/Views/Components/Ui/context-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/Views/Components/Ui/empty";
import { Input } from "@/Views/Components/Ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { Slider } from "@/Views/Components/Ui/slider";
import { Switch } from "@/Views/Components/Ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/Views/Components/Ui/tooltip";
import { cn } from "@/Views/Lib/Cn/cn";
import { RAIL_PAGE_COLUMN } from "@/Views/Models/App/Config/RailPageLayout";
import { ByteSizeLabel } from "@/Views/Models/Files/ByteSizeLabel";
import { WORKSPACE_FILE_DELETED_NOTICE_MS, WORKSPACE_FILE_SEARCH_THRESHOLD } from "@/Views/Models/Files/Config/WorkspaceFilesPanelConfig";
import { DroppedFiles } from "@/Views/Models/Files/DroppedFiles";
import type { WorkspaceFilesPanelProps } from "@/Views/Models/Files/Interfaces/WorkspaceFilesPanelProps";
import type { WorkspaceFileSort } from "@/Views/Models/Files/Types/WorkspaceFileSort";
import { WorkspaceFileGridKeys } from "@/Views/Models/Files/WorkspaceFileGridKeys";
import { WorkspaceFileOrdering } from "@/Views/Models/Files/WorkspaceFileOrdering";
import { WorkspaceFileSelection } from "@/Views/Models/Files/WorkspaceFileSelection";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import { useWorkspaceFileMarquee } from "../../Hooks/Files/useWorkspaceFileMarquee";
import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";
import { WorkspaceFilePreviewDialog } from "./WorkspaceFilePreviewDialog";
import { WorkspaceFileRenameDialog } from "./WorkspaceFileRenameDialog";
import { WorkspaceFileTile } from "./WorkspaceFileTile";

export function WorkspaceFilesPanel({ files, service, read, thumbnails, canPlace, onPlace, onMention, onVectorize, bindUndo, preference, onPreferenceChange }: WorkspaceFilesPanelProps)
{
  const { t } = useTranslation("editor");
  const { notify } = useNotifications();
  const { locked } = useEditLock();
  const [selection, setSelection] = useState(WorkspaceFileSelection.empty);
  const [menuFile, setMenuFile] = useState<WorkspaceFile | null>(null);
  const [opened, setOpened] = useState<WorkspaceFile | null>(null);
  const [renaming, setRenaming] = useState<WorkspaceFile | null>(null);
  const [dragging, setDragging] = useState(false);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<WorkspaceFileSort>("added");
  const pictures = useSyncExternalStore(useCallback((listener: () => void) => thumbnails.subscribe(listener), [thumbnails]), () => thumbnails.get());
  const shown = useMemo(() => WorkspaceFileOrdering.apply(files, query, sort), [files, query, sort]);
  const total = files.reduce((sum, file) => sum + file.sizeBytes, 0);
  const selectedFiles = selection.files(shown);
  const selectedFile = selectedFiles.find((file) => file.id === selection.anchor) ?? selectedFiles.at(-1) ?? null;
  const [grid, setGrid] = useState<HTMLDivElement | null>(null);

  useWorkspaceFileMarquee(grid, () => [...selection.ids], (ids) => setSelection(WorkspaceFileSelection.of(ids)));

  useEffect(() => thumbnails.request(files), [files, thumbnails]);

  const report = (result: WorkspaceFileAddResult | null): void => {
    if (result !== null && result.rejected.length > 0) {
      notify(t("files.rejected", { reasons: result.rejected.join("; ") }), { tone: "error" });
    }

    if (result !== null && result.added.length > 0) {
      setSelection(WorkspaceFileSelection.of(result.added.map((file) => file.id)));
    }
  };

  const refused = (): boolean => {
    if (locked) {
      notify(t("editLock.agentHint"));
    }

    return locked;
  };

  const run = (work: () => Promise<WorkspaceFileAddResult | null>): void => {
    if (refused()) {
      return;
    }

    setAdding(true);
    work().then(report, (error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" })).finally(() => setAdding(false));
  };

  const addFiles = (dropped: readonly File[]): void => {
    if (dropped.length > 0) {
      run(async () => service.add(await Promise.all(dropped.map(async (file) => ({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })))));
    }
  };

  const drop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    addFiles(DroppedFiles.of(event.dataTransfer));
  };

  const dragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!DroppedFiles.carriesFiles(event.dataTransfer)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  };

  const paste = (event: ClipboardEvent<HTMLDivElement>): void => {
    const pasted = DroppedFiles.of(event.clipboardData);

    if (pasted.length > 0) {
      event.preventDefault();
      addFiles(pasted);
    }
  };

  const remove = (removed: readonly WorkspaceFile[]): void => {
    if (removed.length === 0 || refused()) {
      return;
    }

    service.remove(removed.map((file) => file.id));
    setSelection(WorkspaceFileSelection.empty);

    const undo = bindUndo(removed);
    const message = removed.length === 1 ? t("files.deleted", { name: removed[0]?.name }) : t("files.deletedMany", { count: removed.length });

    notify(message, { tone: "info", durationMs: WORKSPACE_FILE_DELETED_NOTICE_MS, action: { label: t("files.undo"), onClick: undo } });
  };

  const saveCopy = (file: WorkspaceFile): void => {
    service.saveCopy(file).then(
      (saved) => saved && notify(t("files.saved", { name: file.name }), { tone: "success" }),
      (error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" }),
    );
  };

  const rename = (id: string, name: string): string | null => {
    if (locked) {
      return t("editLock.agentHint");
    }

    try {
      service.rename(id, name);

      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const next = WorkspaceFileGridKeys.move(event, shown, selectedFile);

    if (next !== null) {
      event.preventDefault();
      setSelection((current) => current.click(shown, next.id, { toggle: false, range: event.shiftKey }));
      event.currentTarget.querySelector<HTMLElement>(`[data-file-id="${next.id}"]`)?.focus();

      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      setSelection(WorkspaceFileSelection.of(shown.map((file) => file.id), selection.anchor));

      return;
    }

    if (event.key === "Escape" && selection.ids.size > 0) {
      event.preventDefault();
      setSelection(WorkspaceFileSelection.empty);

      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(selectedFiles);

      return;
    }

    if (selectedFile === null) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      setOpened(selectedFile);
    } else if (event.key === "F2") {
      event.preventDefault();
      setRenaming(selectedFile);
    }
  };

  const wheel = (event: WheelEvent<HTMLDivElement>): void => {
    if (!event.ctrlKey && !event.metaKey) {
      return;
    }

    const size = preference.tileSize + (event.deltaY < 0 ? FILES_TILE_SIZE.step : -FILES_TILE_SIZE.step);

    onPreferenceChange({ tileSize: Math.min(FILES_TILE_SIZE.max, Math.max(FILES_TILE_SIZE.min, size)) });
  };

  const openMenu = (event: MouseEvent<HTMLDivElement>): void => {
    const id = event.target instanceof Element ? event.target.closest("[data-file-id]")?.getAttribute("data-file-id") : null;
    const file = files.find((candidate) => candidate.id === id);

    if (file === undefined) {
      event.preventDefault();

      return;
    }

    if (!selection.has(file.id)) {
      setSelection(WorkspaceFileSelection.of([file.id]));
    }

    setMenuFile(file);
  };

  const menuFiles = menuFile !== null && selection.has(menuFile.id) ? selectedFiles : [menuFile].filter((file) => file !== null);
  const single = menuFiles.length <= 1;

  const placeable = (file: WorkspaceFile): boolean => canPlace && (WorkspaceFiles.isImage(file) || WorkspaceFiles.isVector(file)) && pictures.get(file.sha256)?.missing !== true;
  const traceable = (file: WorkspaceFile): boolean => WorkspaceFiles.isImage(file) && pictures.get(file.sha256)?.missing !== true;

  return (
    <div
      className={cn(RAIL_PAGE_COLUMN, "nosvg-workspace-page relative flex h-full min-h-0 flex-col gap-5 overflow-hidden bg-background px-4 py-5")}
      data-file-drop="files"
      data-testid="workspace-files"
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDragOver={dragOver}
      onDrop={drop}
      onPaste={paste}
    >
      <WorkspacePageHeader
        actions={
          <>
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <label className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer gap-2")}>
                    <MessageSquare aria-hidden="true" />
                    {t("files.chatAttachments")}
                    <Switch
                      checked={preference.chatAttachmentsInFiles}
                      className={ENABLED_SWITCH_TONE}
                      data-testid="workspace-files-chat-attachments"
                      size="sm"
                      onCheckedChange={(chatAttachmentsInFiles) => onPreferenceChange({ chatAttachmentsInFiles })}
                    />
                  </label>
                </TooltipTrigger>
                <TooltipContent className="max-w-64">{t(preference.chatAttachmentsInFiles ? "files.chatAttachmentsOn" : "files.chatAttachmentsOff")}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {files.length > WORKSPACE_FILE_SEARCH_THRESHOLD && (
              <Input
                aria-label={t("files.search")}
                className="h-8 w-44"
                placeholder={t("files.search")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            )}
            {files.length > 1 && (
              <Select value={sort} onValueChange={(value) => setSort(value as WorkspaceFileSort)}>
                <SelectTrigger aria-label={t("files.sort")} className="h-8 w-32" size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="added">{t("files.sortAdded")}</SelectItem>
                  <SelectItem value="name">{t("files.sortName")}</SelectItem>
                  <SelectItem value="type">{t("files.sortType")}</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Button data-testid="workspace-files-add" disabled={adding} size="sm" variant="outline" onClick={() => run(() => service.pick())}>
              <Plus aria-hidden="true" />
              {adding ? t("files.adding") : t("files.add")}
            </Button>
          </>
        }
        description={t("home:shell.pages.files.description")}
        icon={FolderOpen}
        title={t("home:shell.pages.files.title")}
      />
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs">
        <div className="flex shrink-0 items-center gap-2 border-b px-5 py-3">
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground tabular-nums" data-testid="workspace-files-summary">
            {t("files.summary", { count: files.length, size: ByteSizeLabel.format(total), max: ByteSizeLabel.format(WORKSPACE_FILE_LIMITS.maxTotalBytes) })}
            {selectedFiles.length > 1 && ` · ${t("files.selected", { count: selectedFiles.length })}`}
          </p>
          {files.length > 0 && (
            <Slider
              aria-label={t("files.tileSize")}
              className="w-28"
              data-testid="workspace-files-tile-size"
              max={FILES_TILE_SIZE.max}
              min={FILES_TILE_SIZE.min}
              step={FILES_TILE_SIZE.step}
              value={[preference.tileSize]}
              onValueChange={([tileSize]) => tileSize !== undefined && onPreferenceChange({ tileSize })}
            />
          )}
        </div>
        {files.length === 0 && (
          <Empty className="flex-1 border-0" data-testid="workspace-files-empty">
            <EmptyHeader>
              <FolderOpen aria-hidden="true" className="size-10 text-muted-foreground" strokeWidth={1.5} />
              <EmptyTitle className="text-base">{t("files.emptyTitle")}</EmptyTitle>
              <EmptyDescription className="text-xs">{t("files.emptyDescription")}</EmptyDescription>
              <EmptyDescription className="text-[11px]">{t("files.formats")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {files.length > 0 && (
          <ContextMenu>
            <ContextMenuTrigger asChild onContextMenu={openMenu}>
              <div
                ref={setGrid}
                aria-label={t("files.grid")}
                aria-multiselectable="true"
                className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(var(--file-tile),1fr))] content-start gap-3 overflow-y-auto p-5 outline-none"
                data-testid="workspace-files-grid"
                role="listbox"
                style={{ "--file-tile": `${preference.tileSize}px` } as CSSProperties}
                tabIndex={-1}
                onClick={(event) => event.target === event.currentTarget && setSelection(WorkspaceFileSelection.empty)}
                onKeyDown={keyDown}
                onWheel={wheel}
              >
                {shown.map((file) => (
                  <WorkspaceFileTile
                    key={file.id}
                    file={file}
                    selected={selection.has(file.id)}
                    thumbnail={pictures.get(file.sha256)}
                    onOpen={setOpened}
                    onSelect={(next, keys) => setSelection((current) => current.click(shown, next.id, keys))}
                  />
                ))}
              </div>
            </ContextMenuTrigger>
            {menuFile !== null && (
              <ContextMenuContent className="w-52" data-testid="workspace-file-menu">
                <ContextMenuItem disabled={!single} onSelect={() => setOpened(menuFile)}>
                  <FolderOpen aria-hidden="true" />
                  {t("files.open")}
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => menuFiles.forEach((file) => onMention(file))}>
                  <AtSign aria-hidden="true" />
                  {t("files.mention")}
                </ContextMenuItem>
                <ContextMenuItem disabled={!single || !placeable(menuFile)} onSelect={() => onPlace(menuFile)}>
                  <ImagePlus aria-hidden="true" />
                  {t("files.place")}
                </ContextMenuItem>
                {onVectorize !== undefined && WorkspaceFiles.isImage(menuFile) && (
                  <ContextMenuItem disabled={!single || !traceable(menuFile)} onSelect={() => onVectorize(menuFile)}>
                    <Spline aria-hidden="true" />
                    {t("files.vectorize")}
                  </ContextMenuItem>
                )}
                <ContextMenuSeparator />
                <ContextMenuItem disabled={!single} onSelect={() => setRenaming(menuFile)}>
                  <Pencil aria-hidden="true" />
                  {t("files.rename")}
                </ContextMenuItem>
                <ContextMenuItem disabled={!single} onSelect={() => saveCopy(menuFile)}>
                  <Download aria-hidden="true" />
                  {t("files.saveCopy")}
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem variant="destructive" onSelect={() => remove(menuFiles)}>
                  <Trash2 aria-hidden="true" />
                  {single ? t("files.delete") : t("files.deleteMany", { count: menuFiles.length })}
                </ContextMenuItem>
              </ContextMenuContent>
            )}
          </ContextMenu>
        )}
      </section>
      <div
        aria-hidden={!dragging}
        className={cn(
          "pointer-events-none absolute inset-2 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/60 bg-background/85 text-sm font-medium text-primary opacity-0 transition-opacity duration-150",
          dragging && "opacity-100",
        )}
        data-testid="workspace-files-drop"
      >
        <Upload aria-hidden="true" className="size-6" />
        {t("files.dropHint")}
      </div>
      <WorkspaceFilePreviewDialog
        canPlace={opened !== null && placeable(opened)}
        file={opened}
        read={read}
        thumbnail={opened === null ? undefined : pictures.get(opened.sha256)}
        onClose={() => setOpened(null)}
        onMention={(file) => {
          setOpened(null);
          onMention(file);
        }}
        onPlace={(file) => {
          setOpened(null);
          onPlace(file);
        }}
        {...(onVectorize === undefined || opened === null || !traceable(opened) ? {} : {
          onVectorize: (file: WorkspaceFile) => {
            setOpened(null);
            onVectorize(file);
          },
        })}
        onSaveCopy={saveCopy}
      />
      <WorkspaceFileRenameDialog file={renaming} onClose={() => setRenaming(null)} onRename={rename} />
    </div>
  );
}
