import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import { InspectorSection } from "../../Components/Editor/InspectorSection";
import { SelectionModelFactory } from "../../Models/Editor/Inspector/Models/SelectionModelFactory";
import { ParameterGroupCollector } from "../../Models/Editor/SemanticParameters/Models/ParameterGroupCollector";
import { EditLockFieldset } from "./EditLockFieldset";
import { FrameTextRuns } from "./FrameTextRuns";
import { SelectionInspector } from "./SelectionInspector";
import { SemanticParameters } from "./SemanticParameters";
import { FrameSettingsPanel } from "./Workspace/FrameSettingsPanel";
import { PackSummaryPanel } from "./Workspace/PackSummaryPanel";

const NO_SORTING_LAYERS: readonly SortingLayer[] = [];

export interface InspectorPanelProps
{
  readonly session: EditorSession | null;
  readonly selectedIds: readonly string[];
  readonly onExportSelection?: (ids: readonly string[]) => void | Promise<void>;
  readonly onExportFrame?: () => void;
  readonly projectFiles?: OpenProjectFileService;
  readonly activePack?: Pack | null;
  readonly activeFrame?: Frame | null;
  readonly onWorkspaceChanged?: () => void;
  readonly onOpenProjectSettings?: () => void;
}

export function InspectorPanel({ session, selectedIds, onExportSelection, onExportFrame, projectFiles, activePack, activeFrame, onWorkspaceChanged, onOpenProjectSettings }: InspectorPanelProps)
{
  const sortingLayers = projectFiles?.current()?.sortingLayers ?? NO_SORTING_LAYERS;
  const [, setRevision] = useState(session?.engine.revision ?? 0);
  const documentRevision = session?.engine.revision ?? 0;

  useEffect(() => {
    if (session === null) {
      return;
    }

    return session.subscribe(() => setRevision(session.engine.revision));
  }, [session]);

  const treeState = useMemo(() => {
    void documentRevision;

    return session?.engine.treeState() ?? null;
  }, [documentRevision, session]);

  const semanticTree = useMemo(() => (treeState === null ? null : SemanticTreeProjector.project(treeState)), [treeState]);

  const selectedNodes = useMemo(() =>
    semanticTree === null ? [] : selectedIds
      .map((id) => semanticTree.byId.get(id))
      .filter((node): node is SemanticNode => node !== undefined), [selectedIds, semanticTree]);

  const roots = useMemo(() => SelectionModelFactory.normalize(selectedNodes), [selectedNodes]);

  const selectionModel = useMemo(() => {
    if (treeState === null) {
      return null;
    }

    return SelectionModelFactory.create(treeState.artwork, roots, selectedIds, selectedNodes.length);
  }, [roots, selectedIds, selectedNodes.length, treeState]);

  const allDiagnostics = useMemo(() => {
    void documentRevision;

    return session?.engine.parameterDiagnostics() ?? [];
  }, [documentRevision, session]);

  const diagnostics = useMemo(() => {
    const ids = ParameterGroupCollector.subtreeIds(roots);

    return allDiagnostics.filter((diagnostic) => ids.has(diagnostic.layerId));
  }, [allDiagnostics, roots]);

  const hasSelection = selectedIds.length > 0;

  if (hasSelection && session !== null && selectionModel !== null) {
    return (
      <div
        className="flex min-h-full min-w-0 flex-col gap-0 pb-2 text-xs"
        data-inspector-selection={selectedIds.join(",")}
        data-inspector-mode={selectionModel.stale ? "stale" : "selection"}
      >
        {selectionModel.stale || selectionModel.roots.length === 0 ? <UnavailableSelection /> : (
          <SelectionInspector
            diagnostics={diagnostics}
            model={selectionModel}
            onExportSelection={onExportSelection}
            session={session}
            sortingLayers={sortingLayers}
            {...(onOpenProjectSettings === undefined ? {} : { onManageSortingLayers: onOpenProjectSettings })}
          />
        )}
      </div>
    );
  }

  if (activeFrame !== undefined && activeFrame !== null && projectFiles !== undefined && onWorkspaceChanged !== undefined) {
    return (
      <div
        className="flex min-h-full min-w-0 flex-col gap-0 pb-2 text-xs"
        data-inspector-selection=""
        data-inspector-mode="frame"
      >
        <FrameSettingsPanel
          frame={activeFrame}
          projectFiles={projectFiles}
          onChanged={onWorkspaceChanged}
          {...(session === null || onExportFrame === undefined ? {} : { onExport: onExportFrame })}
        />
        {session !== null && semanticTree !== null && (
          <EditLockFieldset>
            <SemanticParameters diagnostics={allDiagnostics} mode="tree" roots={semanticTree.roots} session={session} />
            <FrameTextRuns roots={semanticTree.roots} session={session} />
          </EditLockFieldset>
        )}
      </div>
    );
  }

  if (activePack !== undefined && activePack !== null) {
    return (
      <div
        className="flex min-h-full min-w-0 flex-col gap-0 pb-2 text-xs"
        data-inspector-selection=""
        data-inspector-mode="pack"
      >
        <PackSummaryPanel
          frameCount={activePack.frameOrder.length}
          pack={activePack}
          onOpenProjectSettings={onOpenProjectSettings ?? (() => undefined)}
        />
      </div>
    );
  }

  if (session !== null) {
    return (
      <div
        className="flex min-h-full min-w-0 flex-col gap-0 pb-2 text-xs"
        data-inspector-selection=""
        data-inspector-mode="unavailable"
      >
        <UnavailableSelection />
      </div>
    );
  }

  return (
    <div
      className="flex min-h-full min-w-0 flex-col gap-0 pb-2 text-xs"
      data-inspector-selection=""
      data-inspector-mode="unavailable"
    >
      <UnavailableSelection />
    </div>
  );
}

function UnavailableSelection()
{
  const { t } = useTranslation("editor");

  return (
    <InspectorSection title={t("inspector.selectionTitle")}>
      <p className="text-xs text-muted-foreground">{t("inspector.unavailable")}</p>
    </InspectorSection>
  );
}
