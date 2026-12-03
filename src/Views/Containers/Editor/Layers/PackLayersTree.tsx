import { type KeyboardEvent, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type NodeApi, Tree, type TreeApi } from "react-arborist";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { Button } from "@/Views/Components/Ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/Views/Components/Ui/empty";
import { cn } from "@/Views/Lib/Cn/cn";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

import { LayersDropCursor, LayersEmptyState, LayersTreeRow } from "../../../Components/Editor/Layers/LayersPanelRows";
import { PackTreeContextMenu } from "../../../Components/Editor/Layers/PackTreeContextMenu";
import { PackTreeNode } from "../../../Components/Editor/Layers/PackTreeRows";
import { PackTreeToolbar } from "../../../Components/Editor/Layers/PackTreeToolbar";
import { useLayersTreeExpansion } from "../../../Hooks/Editor/useLayersTreeExpansion";
import { usePackTreeFrameActions } from "../../../Hooks/Editor/usePackTreeFrameActions";
import { usePackTreeLayerMenuActions } from "../../../Hooks/Editor/usePackTreeLayerMenuActions";
import { usePackTreeMenu } from "../../../Hooks/Editor/usePackTreeMenu";
import { usePackTreeMutations } from "../../../Hooks/Editor/usePackTreeMutations";
import { usePackTreeNodeActions } from "../../../Hooks/Editor/usePackTreeNodeActions";
import { usePackTreeSelection } from "../../../Hooks/Editor/usePackTreeSelection";
import type { LayerEditingMenu } from "../../../Models/Editor/Layers/Interfaces/LayerEditingMenu";
import type { LayerTreeItem } from "../../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import type { PackTreeItem } from "../../../Models/Editor/Layers/Interfaces/PackTreeItem";
import { LayersPanelNodeActionsContext } from "../../../Models/Editor/Layers/LayersPanelNodeActionsContext";
import { LayersTreeAdapter } from "../../../Models/Editor/Layers/LayersTreeAdapter";
import { PackTreeAdapter } from "../../../Models/Editor/Layers/PackTreeAdapter";
import { PackTreeDropPlanner } from "../../../Models/Editor/Layers/PackTreeDropPlanner";
import { PackTreeNodeActionsContext } from "../../../Models/Editor/Layers/PackTreeNodeActionsContext";
import { SemanticTreeCache } from "../../../Models/Editor/Layers/SemanticTreeCache";

export type PackLayersTreeProps = {
  readonly projectFiles: OpenProjectFileService;
  readonly project: ProjectFile;
  readonly activePackId: PackId | null;
  readonly activeFrameId: FrameId | null;
  readonly liveFrameId: FrameId | null;
  readonly selectedIds: readonly string[];
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onSelectionChange: (ids: readonly string[]) => void;
  readonly onExportSelection?: (ids: readonly string[]) => void | Promise<void>;
  readonly layerEditing?: LayerEditingMenu;
  readonly onImportSvg?: (frameId: FrameId) => void;
  readonly onPasteImage?: (frameId: FrameId) => void;
  readonly onFrameCreated?: (frameId: FrameId) => void;
  readonly onFocusFrame?: (frameId: FrameId) => void;
  readonly onChanged: () => void;
  readonly className?: string;
};

const DEFAULT_TREE_HEIGHT = 360;
const TREE_ROW_HEIGHT = 30;

export function PackLayersTree({
  projectFiles,
  project,
  activePackId,
  activeFrameId,
  liveFrameId,
  selectedIds,
  onSelectFrame,
  onSelectionChange,
  onExportSelection,
  layerEditing,
  onImportSvg,
  onPasteImage,
  onFrameCreated,
  onFocusFrame,
  onChanged,
  className,
}: PackLayersTreeProps)
{
  const { t } = useTranslation("editor");
  const preferences = useContext(PreferencesContext);
  const treeRef = useRef<TreeApi<LayerTreeItem> | undefined>(undefined);
  const treeContainerRef = useRef<HTMLDivElement>(null);
  const [filterTerm, setFilterTerm] = useState("");
  const [treeHeight, setTreeHeight] = useState(DEFAULT_TREE_HEIGHT);

  const coordinator: ProjectTransactionCoordinator | null = projectFiles.coordinator();
  const activePack = project.packs.find((pack) => pack.id === activePackId) ?? project.packs[0] ?? null;

  const activeFrames = useMemo(() => {
    if (activePack === null) {
      return [];
    }

    return project.frames.filter((frame) => frame.packId === activePack.id);
  }, [project, activePack]);

  const services = useMemo(() => {
    const map = new Map<string, LayerService>();

    if (coordinator === null) {
      return map;
    }

    for (const frame of activeFrames) {
      try {
        map.set(frame.id, new LayerService(coordinator.adapterFor(frame.id).engine));
      } catch {
      }
    }

    return map;
  }, [coordinator, activeFrames]);

  const [semanticTrees] = useState(() => new SemanticTreeCache());

  const trees = useMemo(() => {
    const map = new Map<string, SemanticTree>();

    if (coordinator === null) {
      return map;
    }

    for (const frame of activeFrames) {
      try {
        map.set(frame.id, semanticTrees.project(coordinator.adapterFor(frame.id).engine));
      } catch {
      }
    }

    return map;
  }, [activeFrames, coordinator, semanticTrees]);

  const treeItems = useMemo(() => {
    if (activePack === null) {
      return [];
    }

    return PackTreeAdapter.project(activePack, activeFrames, trees, project.sortingLayers);
  }, [activePack, activeFrames, trees, project.sortingLayers]);

  const frameOrderStrings = useMemo(() => (activePack === null ? [] : [...activePack.frameOrder]), [activePack]);

  const nodeIds = useMemo(() => {
    const ids = new Set<string>();

    const visit = (items: readonly PackTreeItem[]): void => {
      for (const item of items) {
        ids.add(item.id);
        visit(item.children ?? []);
      }
    };

    visit(treeItems);

    return ids;
  }, [treeItems]);

  const layerCount = useMemo(() => {
    let count = 0;

    for (const tree of trees.values()) {
      count += tree.byId.has(BASE_LAYER_ID) ? Math.max(0, tree.byId.size - 1) : tree.byId.size;
    }

    return count;
  }, [trees]);

  const { locked } = useEditLock();
  const refusal = locked ? t("editLock.agentHint") : null;
  const serviceOf = useCallback((frameId: string): LayerService | null => services.get(frameId) ?? null, [services]);
  const mutations = usePackTreeMutations({ coordinator, liveFrameId, serviceOf, refusal }, t, onChanged);

  const frameActions = usePackTreeFrameActions({
    activePack,
    coordinator: locked ? null : coordinator,
    setCommandError: mutations.setCommandError,
    onChanged,
    onSelectFrame,
    ...(onFrameCreated === undefined ? {} : { onFrameCreated }),
  }, t);

  const ancestorOf = useCallback((id: string): readonly string[] => {
    const frameId = PackTreeAdapter.frameIdOf(id);

    if (frameId === null || PackTreeAdapter.isFrameNodeId(id)) {
      return [];
    }

    const tree = trees.get(frameId);

    if (tree === undefined) {
      return [PackTreeAdapter.frameNodeId(frameId)];
    }

    const layerId = PackTreeAdapter.layerIdOf(id);

    if (layerId === null) {
      return [PackTreeAdapter.frameNodeId(frameId)];
    }

    const ancestors = LayersTreeAdapter.findAncestors(tree, layerId).filter((ancestor) => ancestor !== BASE_LAYER_ID);

    return [
      PackTreeAdapter.frameNodeId(frameId),
      ...ancestors.map((ancestor) => PackTreeAdapter.layerNodeId(frameId, ancestor)),
    ];
  }, [trees]);

  const initialExpandedIds = useMemo(() => {
    return frameOrderStrings.map((frameId) => PackTreeAdapter.frameNodeId(frameId));
  }, [frameOrderStrings]);

  const expandableIds = useMemo(() => LayersTreeAdapter.allExpandableIds(treeItems), [treeItems]);
  const treeItemSignature = useMemo(() => [...nodeIds].sort().join("\u0000"), [nodeIds]);
  const filterMatchCount = useMemo(() => PackTreeAdapter.countFilterMatches(treeItems, filterTerm), [filterTerm, treeItems]);

  const {
    expandedIds,
    keepExpanded,
    treePreferenceLoaded,
    handleToggle,
    handleOpenAll,
    handleCloseAll,
    handleKeepExpanded,
    revealSelection,
  } = useLayersTreeExpansion(treeRef, preferences, expandableIds, { initialExpandedIds, ancestorOf }, treeItemSignature);

  const selection = usePackTreeSelection({
    treeRef,
    treeContainerRef,
    activeFrameId,
    selectedIds,
    trees,
    nodeIds,
    revealSelection,
    treePreferenceLoaded,
    onSelectFrame,
    onSelectionChange,
  });

  const { menu, menuOriginRef, openContextMenu, openBackgroundMenu, closeMenu, handleCloseAutoFocus } = usePackTreeMenu({
    internalSelection: selection.internalSelection,
    applyTreeSelection: selection.applyTreeSelection,
  });

  const focusFrame = useCallback((frameId: string): void => onFocusFrame?.(frameId as FrameId), [onFocusFrame]);

  const nodeActions = usePackTreeNodeActions({
    activeFrameId,
    toggleVisibility: mutations.toggleVisibility,
    toggleLock: mutations.toggleLock,
    openContextMenu,
    focusFrame,
  }, t);

  useEffect(() => {
    const element = treeContainerRef.current;

    if (element === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) {
        return;
      }

      setTreeHeight(Math.max(1, Math.round(entry.contentRect.height)));
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const selectAfterLayerMutation = useCallback((frameId: string, plainIds: readonly string[]): void => {
    selection.applyTreeSelection(plainIds.map((id) => PackTreeAdapter.layerNodeId(frameId, id)));
    selection.focusTreeRow(plainIds.length === 0 ? null : PackTreeAdapter.layerNodeId(frameId, plainIds[0] as string), menuOriginRef.current);
  }, [menuOriginRef, selection]);

  const activeTree = activeFrameId === null ? undefined : trees.get(activeFrameId);
  const hasLayerSelection = selection.activePlainSelection.length > 0;

  const canUngroup = selection.activePlainSelection.length === 1
    && (activeTree?.byId.get(selection.activePlainSelection[0] as string)?.children.length ?? 0) > 0;

  const canRenameLayer = selection.activePlainSelection.length === 1
    && !(activeTree?.byId.get(selection.activePlainSelection[0] as string)?.locked ?? false);

  const handleRenameAction = useCallback((ids: readonly string[]): void => {
    const id = ids[0];

    if (id !== undefined) {
      void treeRef.current?.edit(id);
    }
  }, []);

  const layerMenuActions = usePackTreeLayerMenuActions({ mutations, trees, treeRef, selectAfterLayerMutation, startRename: handleRenameAction });

  const handleMove = useCallback(({ dragIds, parentId, index }: { dragIds: string[]; parentId: string | null; index: number }): void => {
    if (refusal !== null) {
      mutations.setCommandError(refusal);

      return;
    }

    if (filterTerm.trim().length > 0) {
      mutations.setCommandError(t("layers.errors.filteredMove"));

      return;
    }

    if (activePack === null || coordinator === null) {
      mutations.setCommandError(t("layers.errors.failed"));

      return;
    }

    const plan = PackTreeDropPlanner.plan({ trees, frameOrder: frameOrderStrings, dragIds, parentId, displayIndex: index });

    if (plan.outcome === "rejected") {
      mutations.setCommandError(t(`layers.errors.drop.${plan.reason}`));

      return;
    }

    if (plan.outcome === "frame-reorder") {
      try {
        FrameCrudService.reorderFrames(coordinator, activePack.id, plan.frameIds.map((id) => id as FrameId));
        onChanged();
      } catch (error) {
        frameActions.failFrameOp(error);
      }

      return;
    }

    if (mutations.moveLayers(plan.frameId, plan.layerIds, plan.parentLayerId, plan.documentIndex)) {
      selection.applyTreeSelection(plan.layerIds.map((id) => PackTreeAdapter.layerNodeId(plan.frameId, id)));
    }
  }, [activePack, coordinator, filterTerm, frameActions, frameOrderStrings, mutations, onChanged, refusal, selection, t, trees]);

  const handleDropDisabled = useCallback(({ parentNode, dragNodes, index }: {
    parentNode: NodeApi<LayerTreeItem>;
    dragNodes: NodeApi<LayerTreeItem>[];
    index: number;
  }): boolean => {
    if (filterTerm.trim().length > 0) {
      return true;
    }

    const plan = PackTreeDropPlanner.plan({
      trees,
      frameOrder: frameOrderStrings,
      dragIds: dragNodes.map((node) => node.id),
      parentId: parentNode.isRoot ? null : parentNode.id,
      displayIndex: index,
    });

    return plan.outcome === "rejected";
  }, [filterTerm, frameOrderStrings, trees]);

  const handleRename = useCallback(({ id, name }: { id: string; name: string }): void => {
    if (refusal !== null) {
      mutations.setCommandError(refusal);

      return;
    }

    if (PackTreeAdapter.isFrameNodeId(id)) {
      const frameId = PackTreeAdapter.frameIdOf(id);

      if (frameId === null || coordinator === null) {
        mutations.setCommandError(t("layers.errors.failed"));

        return;
      }

      try {
        FrameCrudService.renameFrame(coordinator, frameId as FrameId, name.trim());
        mutations.setCommandError(null);
        onChanged();
      } catch (error) {
        frameActions.failFrameOp(error);
        selection.focusTreeRow(id, null);
      }

      return;
    }

    const frameId = PackTreeAdapter.frameIdOf(id);
    const layerId = PackTreeAdapter.layerIdOf(id);

    if (frameId === null || layerId === null) {
      return;
    }

    const succeeded = mutations.renameLayer(frameId, layerId, name);

    if (!succeeded) {
      selection.focusTreeRow(id, null);
    }
  }, [coordinator, frameActions, mutations, onChanged, refusal, selection, t]);

  const handleDeleteKeys = useCallback(({ ids }: { ids: string[] }): void => {
    if (refusal !== null) {
      mutations.setCommandError(refusal);

      return;
    }

    const frameIds = ids.filter((id) => PackTreeAdapter.isFrameNodeId(id)).map((id) => PackTreeAdapter.frameIdOf(id) as string);
    const layerIds = ids.filter((id) => !PackTreeAdapter.isFrameNodeId(id));

    if (frameIds.length > 0) {
      frameActions.deleteFrames(frameIds);

      return;
    }

    const byFrame = new Map<string, string[]>();

    for (const id of layerIds) {
      const frameId = PackTreeAdapter.frameIdOf(id);
      const layerId = PackTreeAdapter.layerIdOf(id);

      if (frameId === null || layerId === null) {
        continue;
      }

      byFrame.set(frameId, [...(byFrame.get(frameId) ?? []), layerId]);
    }

    const survivors: string[] = [];

    for (const [frameId, plainIds] of byFrame) {
      const survivor = mutations.deleteLayers(frameId, plainIds);

      if (survivor !== null) {
        survivors.push(PackTreeAdapter.layerNodeId(frameId, survivor));
      }
    }

    if (survivors.length > 0) {
      selection.applyTreeSelection([survivors[0] as string]);
      selection.focusTreeRow(survivors[0] as string, menuOriginRef.current);
    } else {
      selection.applyTreeSelection([]);
    }
  }, [frameActions, menuOriginRef, mutations, refusal, selection]);

  const handlersRef = useRef({ handleMove, handleDropDisabled, handleRename, handleDeleteKeys, handleTreeSelect: selection.handleTreeSelect, handleToggle, filterTerm, locked });
  handlersRef.current = { handleMove, handleDropDisabled, handleRename, handleDeleteKeys, handleTreeSelect: selection.handleTreeSelect, handleToggle, filterTerm, locked };
  const initialOpenState = useMemo(() => Object.fromEntries(expandedIds.map((id) => [id, true])), [expandedIds]);

  const tree = useMemo(() => (
    <Tree
      ref={treeRef}
      aria-label={t("layers.treeLabel")}
      className="nosvg-layer-tree"
      children={PackTreeNode}
      data={treeItems}
      disableDrag={(item) => item.locked || handlersRef.current.locked || handlersRef.current.filterTerm.trim().length > 0}
      disableDrop={(args) => handlersRef.current.handleDropDisabled(args)}
      disableEdit={(item) => item.locked || handlersRef.current.locked}
      height={treeHeight}
      idAccessor="id"
      indent={16}
      initialOpenState={initialOpenState}
      openByDefault={false}
      overscanCount={8}
      renderCursor={LayersDropCursor}
      renderRow={LayersTreeRow}
      rowHeight={TREE_ROW_HEIGHT}
      selectionFollowsFocus
      searchMatch={(node, term) => PackTreeAdapter.matchesFilter(node.data as PackTreeItem, term)}
      searchTerm={filterTerm}
      width="100%"
      onDelete={(args) => handlersRef.current.handleDeleteKeys(args)}
      onMove={(args) => handlersRef.current.handleMove(args)}
      onRename={(args) => handlersRef.current.handleRename(args)}
      onSelect={(nodes) => handlersRef.current.handleTreeSelect(nodes)}
      onToggle={(id) => handlersRef.current.handleToggle(id)}
    />
  ), [filterTerm, initialOpenState, t, treeHeight, treeItems]);

  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const api = treeRef.current;
    const typing = event.target instanceof Element && event.target.closest("input, textarea, [contenteditable='true']") !== null;

    if (event.key !== "Delete" || event.defaultPrevented || typing || api === undefined || api.isEditing) {
      return;
    }

    const ids = [...api.selectedIds];

    if (ids.length > 0) {
      event.preventDefault();
      handleDeleteKeys({ ids });
    }
  };

  if (activePack === null) {
    return null;
  }

  const isEmptyPack = treeItems.length === 0;
  const hasNoFilterMatches = filterTerm.trim().length > 0 && filterMatchCount === 0;

  let treeContent: React.ReactNode = (
    <LayersPanelNodeActionsContext.Provider value={nodeActions}>
      <PackTreeNodeActionsContext.Provider value={nodeActions}>
        {tree}
      </PackTreeNodeActionsContext.Provider>
    </LayersPanelNodeActionsContext.Provider>
  );

  if (isEmptyPack) {
    treeContent = (
      <Empty data-testid="empty-pack-state">
        <EmptyHeader>
          <EmptyTitle>{t("workspace.emptyPackTitle")}</EmptyTitle>
          <EmptyDescription>{t("workspace.emptyPackDescription")}</EmptyDescription>
        </EmptyHeader>
        <Button className="h-7 px-2 text-xs" type="button" onClick={() => frameActions.createFrame(null)}>
          {t("workspace.createFrame")}
        </Button>
      </Empty>
    );
  } else if (hasNoFilterMatches) {
    treeContent = <LayersEmptyState message={t("layers.noMatches")} />;
  }

  return (
    <div
      className={cn("flex h-full min-h-0 min-w-0 flex-col overflow-hidden", className)}
      data-testid="pack-layers-tree"
      onContextMenu={openBackgroundMenu}
    >
      <PackTreeToolbar
        frameCount={activeFrames.length}
        layerCount={layerCount}
        filterTerm={filterTerm}
        onFilterChange={setFilterTerm}
        onAddFrame={() => frameActions.createFrame(activeFrameId)}
        onImportSvg={activeFrameId === null || onImportSvg === undefined ? null : () => onImportSvg(activeFrameId)}
        onPasteImage={activeFrameId === null || onPasteImage === undefined ? null : () => onPasteImage(activeFrameId)}
        canRenameLayer={canRenameLayer}
        hasLayerSelection={hasLayerSelection}
        canUngroup={canUngroup}
        canExport={onExportSelection !== undefined}
        onRenameSelection={() => {
          if (activeFrameId !== null) {
            handleRenameAction(selection.activePlainSelection.map((id) => PackTreeAdapter.layerNodeId(activeFrameId, id)));
          }
        }}
        onDuplicateSelection={() => {
          if (activeFrameId === null) {
            return;
          }

          const created = mutations.duplicateLayers(activeFrameId, selection.activePlainSelection);

          if (created.length > 0) {
            selectAfterLayerMutation(activeFrameId, created);
          }
        }}
        onGroupSelection={() => {
          if (activeFrameId === null) {
            return;
          }

          const groupId = mutations.groupLayers(activeFrameId, selection.activePlainSelection);

          if (groupId !== null) {
            selectAfterLayerMutation(activeFrameId, [groupId]);
          }
        }}
        onUngroupSelection={() => {
          if (activeFrameId === null) {
            return;
          }

          const survivors = mutations.ungroupLayer(activeFrameId, selection.activePlainSelection[0] as string);

          if (survivors.length > 0) {
            selectAfterLayerMutation(activeFrameId, survivors);
          }
        }}
        onDeleteSelection={() => {
          if (activeFrameId === null) {
            return;
          }

          const survivor = mutations.deleteLayers(activeFrameId, selection.activePlainSelection);
          selectAfterLayerMutation(activeFrameId, survivor === null ? [] : [survivor]);
        }}
        onExportSelection={() => {
          if (onExportSelection === undefined) {
            return;
          }

          void Promise.resolve(onExportSelection(selection.activePlainSelection)).catch((error: unknown) => {
            mutations.setCommandError(mutations.displayError(error));
          });
        }}
        filterMatchCount={filterMatchCount}
        selectionCount={selection.activePlainSelection.length}
        keepExpanded={keepExpanded}
        onExpandAll={handleOpenAll}
        onCollapseAll={handleCloseAll}
        onToggleKeepExpanded={handleKeepExpanded}
      />
      <div ref={treeContainerRef} className="relative min-h-0 min-w-0 flex-1" onKeyDown={handleTreeKeyDown}>
        {treeContent}
      </div>
      {menu !== null && (
        <PackTreeContextMenu
          key={menu.key}
          position={menu.position}
          target={menu.target}
          trees={trees}
          layerEditing={layerEditing ?? null}
          onExportLayers={onExportSelection === undefined ? null : (ids) => {
            void Promise.resolve(onExportSelection(ids)).catch((error: unknown) => {
              mutations.setCommandError(mutations.displayError(error));
            });
          }}
          onClose={closeMenu}
          onCloseAutoFocus={handleCloseAutoFocus}
          onRenameNode={(nodeId) => handleRenameAction([nodeId])}
          {...layerMenuActions}
          onDuplicateFrame={frameActions.duplicateFrame}
          onAddFrame={frameActions.createFrame}
          onDeleteFrames={frameActions.deleteFrames}
          onImportSvg={onImportSvg === undefined ? null : (frameId) => onImportSvg(frameId as FrameId)}
          onPasteImage={onPasteImage === undefined ? null : (frameId) => onPasteImage(frameId as FrameId)}
          onFocusFrame={focusFrame}
        />
      )}
      {mutations.commandError !== null && (
        <p
          aria-live="assertive"
          className="border-t px-2 py-1 text-xs text-destructive"
          role="alert"
        >
          {mutations.commandError}
        </p>
      )}
    </div>
  );
}
