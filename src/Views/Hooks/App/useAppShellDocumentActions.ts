import type { TFunction } from "i18next";
import { useCallback } from "react";

import type { PngExportResult } from "@/Application/Documents/Interfaces/PngExportResult";
import type { SelectedAssetExportRequest } from "@/Application/Documents/Interfaces/SelectedAssetExportRequest";
import type { SelectedAssetExportResult } from "@/Application/Documents/Interfaces/SelectedAssetExportResult";
import type { SvgExportResult } from "@/Application/Documents/Interfaces/SvgExportResult";
import { isLayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";
import { ProjectBranchNamer } from "@/Application/Projects/ProjectFiles/Models/ProjectBranchNamer";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { CapturedSelectionExport } from "@/Views/Containers/Editor/SelectionExportDialog";

import type { AppShellDocumentActions } from "@/Views/Layouts/Shell/Interfaces/AppShellDocumentActions";
import { ExportBackgroundResolver } from "@/Views/Layouts/Shell/Models/ExportBackgroundResolver";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

export function useAppShellDocumentActions(
  editorSession: EditorSession | null,
  editorSessionRef: React.RefObject<EditorSession | null>,
  homeService: HomeService,
  t: TFunction,
  setSelectionExport: (request: CapturedSelectionExport | null) => void,
  selectedLayerIds: readonly string[],
): AppShellDocumentActions
{
  const { notify } = useNotifications();

  const saveAsCurrentDocument = useCallback(async (): Promise<void> => {
    if (editorSession === null) {
      return;
    }

    try {
      const baseName = homeService.projectFiles.current()?.name ?? editorSession.title;
      const branching = homeService.projectFiles.canonicalPath() !== null;
      const suggestedName = branching ? ProjectBranchNamer.suggestedName(baseName, t("editor:saveAs.copySuffix")) : baseName;
      await homeService.workflows.saveAsDocument(editorSession, { suggestedName });
    } catch (error) {
      console.warn("[nosvg] Save As failed", error);
      notify(t("home:dropFailed"), { tone: "error" });
      throw error;
    }
  }, [editorSession, homeService.projectFiles, homeService.workflows, notify, t]);

  const openSelectionExport = useCallback((ids: readonly string[]): void => {
    if (editorSession === null || ids.length === 0) {
      return;
    }

    const capturedSession = editorSession;
    const painted = DrawOrderRendering.document(capturedSession.engine.snapshot(capturedSession.documentId), homeService.projectFiles.current()?.sortingLayers ?? []);
    const snapshot = painted.document;

    setSelectionExport({
      snapshot,
      layerIds: [...DrawOrderRendering.expandIds(ids, painted.aliases)],
      suggestedName: capturedSession.title,
      isCurrent: () =>
        editorSessionRef.current === capturedSession
        && !capturedSession.disposed
        && capturedSession.engine.revision === snapshot.revision,
    });
  }, [editorSession, editorSessionRef, homeService, setSelectionExport]);

  const openDocumentExport = useCallback((frame?: Frame | null): void => {
    if (editorSession === null) {
      return;
    }

    const capturedSession = editorSession;
    const snapshot = DrawOrderRendering.document(capturedSession.engine.snapshot(capturedSession.documentId), homeService.projectFiles.current()?.sortingLayers ?? []).document;
    const canvas = capturedSession.engine.manifest.canvas;
    const width = frame == null ? canvas.width : Math.round(frame.rect.width);
    const height = frame == null ? canvas.height : Math.round(frame.rect.height);
    const hasFrame = frame != null;
    let background: RenderBackground = ExportBackgroundResolver.resolve(capturedSession.engine.manifest.export);

    if (hasFrame && frame !== null && frame !== undefined) {
      if (frame.background.mode === "solid") {
        background = { kind: "solid", color: frame.background.color };
      } else {
        background = { kind: "transparent" };
      }
    }

    setSelectionExport({
      snapshot,
      layerIds: [],
      suggestedName: frame?.name ?? capturedSession.title,
      initialFormat: "png",
      initialSettings: {
        width,
        height,
        aspectLocked: true,
        scalePreset: "1x",
        background,
        padding: 0,
      },
      aspectRatio: height > 0 ? width / height : canvas.viewBox.width / canvas.viewBox.height,
      isCurrent: () =>
        editorSessionRef.current === capturedSession
        && !capturedSession.disposed
        && capturedSession.engine.revision === snapshot.revision,
    });
  }, [editorSession, editorSessionRef, homeService, setSelectionExport]);

  const exportSelectedAsset = useCallback(async (request: SelectedAssetExportRequest): Promise<void> => {
    try {
      const useSelectionExporter = request.layerIds.length > 0 || isLayeredExportFormat(request.format);
      const isPngDocument = request.format === "png";
      const canExportSvg = editorSession !== null;
      let result: SelectedAssetExportResult | PngExportResult | SvgExportResult | null;

      if (useSelectionExporter) {
        result = await homeService.workflows.exportSelection(request);
      } else if (isPngDocument) {
        result = await homeService.workflows.exportPngDocument(request);
      } else if (!canExportSvg || editorSession === null) {
        result = null;
      } else {
        result = await homeService.workflows.exportSvgDocument(editorSession, {
          snapshot: request.snapshot,
          signal: request.signal,
          isCurrent: request.isCurrent,
          onProgress: request.onProgress,
          ...(request.suggestedName === undefined ? {} : { suggestedName: request.suggestedName }),
        });
      }

      if (result === null) {
        return;
      }

      if (result.status === "cancelled" || result.path === null) {
        return;
      }

      const hasWarnings = result.warnings.length > 0;

      let successMessage = t("home:exportedAsset", {
        format: request.format.toUpperCase(),
        path: result.path,
      });

      if (hasWarnings) {
        successMessage = t("home:exportedAssetWithWarnings", {
          format: request.format.toUpperCase(),
          path: result.path,
          warnings: t("home:exportWarnings", {
            count: result.warnings.length,
            warnings: result.warnings.slice(0, 2).join(" "),
          }),
        });
      }

      notify(successMessage, { completion: true });
    } catch (error) {
      console.warn("[nosvg] export failed", error);
      notify(t("home:assetExportFailed", { format: request.format.toUpperCase() }), { tone: "error", completion: true });
      throw error;
    }
  }, [editorSession, homeService.workflows, notify, t]);

  const exportCurrentDocument = useCallback((): Promise<void> => {
    if (editorSession === null) {
      return Promise.resolve();
    }

    if (selectedLayerIds.length > 0) {
      openSelectionExport(selectedLayerIds);

      return Promise.resolve();
    }

    openDocumentExport();

    return Promise.resolve();
  }, [editorSession, openDocumentExport, openSelectionExport, selectedLayerIds]);

  const showImportSummary = useCallback((session: EditorSession | null): void => {
    const summary = session?.metadata.importSummary;

    if (summary === undefined || !summary.materialChanges) {
      return;
    }

    const warningDetail = summary.warnings.slice(0, 2).join(" ");

    notify(t("home:importSummary", {
      layers: t("common:count.layers", { count: summary.managedLayerCount }),
      warnings: summary.warnings.length === 0 ? t("home:noImportWarnings") : t("home:importWarnings", {
        count: summary.warnings.length,
        warnings: warningDetail,
      }),
    }));
  }, [notify, t]);

  return {
    saveAsCurrentDocument,
    openSelectionExport,
    openDocumentExport,
    exportSelectedAsset,
    exportCurrentDocument,
    showImportSummary,
  };
}
