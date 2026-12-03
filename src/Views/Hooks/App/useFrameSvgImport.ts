import type { TFunction } from "i18next";
import { useCallback, useEffect, useRef } from "react";

import { FileDropClassifier } from "@/Application/Documents/FileDrop/FileDropClassifier";
import { FileDropNaming } from "@/Application/Documents/FileDrop/FileDropNaming";
import type { DocumentWorkflowService } from "@/Application/Documents/Interfaces/DocumentWorkflowService";
import type { FileDropInput } from "@/Application/Documents/Interfaces/FileDropInput";
import type { FrameSvgImportSource } from "@/Application/Documents/Types/FrameSvgImportSource";
import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { IMAGE_LAYER_ENCODING } from "@/Views/Lib/Raster/Config/ImageLayerEncoding";
import { RasterImageNormalizer } from "@/Views/Lib/Raster/RasterImageNormalizer";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import { FRAME_IMPORT_ACCEPT, IMAGE_LAYER_REJECTED_FORMATS } from "../../Models/Editor/Workspace/Config/ImageLayerConfig";
import { FrameImagePasteTarget } from "../../Models/Editor/Workspace/FrameImagePasteTarget";
import { FrameSvgImportNotice } from "../../Models/Editor/Workspace/FrameSvgImportNotice";
import type { CanvasDropTarget } from "../../Models/Editor/Workspace/Interfaces/CanvasDropTarget";

export type FrameSvgImportDeps = {
  readonly workflows: DocumentWorkflowService;
  readonly project: ProjectFile | null;
  readonly activeFrameId: FrameId | null;
  readonly selectedLayerIds: readonly string[];
  readonly liveFrameId: FrameId | null;
  readonly readClipboardImage: () => Promise<ClipboardImage | null>;
  readonly readClipboardText: () => Promise<string | null>;
  readonly selectFrame: (frameId: FrameId) => void;
  readonly selectLayers: (ids: readonly string[]) => void;
  readonly t: TFunction;
};

export function useFrameSvgImport(deps: FrameSvgImportDeps)
{
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const { notify } = useNotifications();
  const lockedRef = useRef(false);

  lockedRef.current = useEditLock().locked;

  const runImport = useCallback(async (input: { readonly frameId: FrameId; readonly source: FrameSvgImportSource; readonly anchor: Point | null }): Promise<void> => {
    const { workflows, project, activeFrameId, selectedLayerIds, liveFrameId, selectFrame, selectLayers, t } = depsRef.current;

    if (lockedRef.current) {
      notify(t("editor:editLock.agentHint"));

      return;
    }

    const aboveLayerId = input.anchor === null && input.frameId === activeFrameId ? (selectedLayerIds.at(-1) ?? null) : null;
    const frameName = project?.frames.find((frame) => frame.id === input.frameId)?.name ?? "";
    const sourceName = FileDropNaming.sourceNameOf(input.source);

    try {
      const outcome = await workflows.importSvgIntoFrame({ frameId: input.frameId, source: input.source, anchor: input.anchor, bridgeCommit: input.frameId !== liveFrameId, aboveLayerId });
      selectFrame(outcome.frameId);
      selectLayers([outcome.layerId]);
      const key = input.source.kind === "raster" ? "editor:workspace.importedImage" : FrameSvgImportNotice.keyOf(outcome);
      notify(t(key, { name: sourceName, frame: frameName }));
    } catch (error) {
      console.warn("[nosvg] frame import failed", error);
      notify(t("editor:workspace.errors.importSvg", { reason: error instanceof Error ? error.message : String(error) }), { tone: "error" });
    }
  }, [notify]);

  const importImage = useCallback(async (input: { readonly frameId: FrameId; readonly blob: Blob; readonly name: string; readonly anchor: Point | null }): Promise<void> => {
    const { t } = depsRef.current;
    const name = input.name.toLowerCase();
    const rejected = IMAGE_LAYER_REJECTED_FORMATS.mediaTypes.includes(input.blob.type) || IMAGE_LAYER_REJECTED_FORMATS.extensions.some((extension) => name.endsWith(extension));

    if (rejected) {
      notify(t("editor:workspace.errors.gifNotSupported", { name: input.name }), { tone: "error" });

      return;
    }

    try {
      const image = await RasterImageNormalizer.normalize(input.blob, IMAGE_LAYER_ENCODING);
      await runImport({ frameId: input.frameId, source: { kind: "raster", image, name: input.name }, anchor: input.anchor });
    } catch (error) {
      console.warn("[nosvg] image import failed", error);
      notify(t("editor:workspace.errors.importImage", { reason: error instanceof Error ? error.message : String(error) }), { tone: "error" });
    }
  }, [notify, runImport]);

  const importFile = useCallback(async (frameId: FrameId, file: File, anchor: Point | null): Promise<void> => {
    const isSvg = file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");

    if (isSvg) {
      await runImport({ frameId, source: { kind: "content", content: await file.text(), name: file.name }, anchor });

      return;
    }

    await importImage({ frameId, blob: file, name: file.name, anchor });
  }, [importImage, runImport]);

  const importFromPicker = useCallback((frameId: FrameId): void => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = FRAME_IMPORT_ACCEPT;

    input.addEventListener("change", () => {
      const file = input.files?.[0];

      if (file !== undefined) {
        void importFile(frameId, file, null);
      }
    }, { once: true });

    input.click();
  }, [importFile]);

  const pasteImage = useCallback(async (frameId: FrameId): Promise<void> => {
    const { readClipboardImage, readClipboardText, t } = depsRef.current;
    const text = await readClipboardText().catch(() => null);

    if (text !== null && FileDropClassifier.isSvgMarkup(text)) {
      await runImport({ frameId, source: { kind: "content", content: text, name: t("editor:workspace.clipboardSvgName") }, anchor: null });

      return;
    }

    let image: ClipboardImage | null = null;

    try {
      image = await readClipboardImage();
    } catch (error) {
      console.warn("[nosvg] clipboard read failed", error);
    }

    if (image === null) {
      notify(t("editor:workspace.clipboardHasNothing"), { tone: "info" });

      return;
    }

    await importImage({ frameId, blob: new Blob([new Uint8Array(image.png)], { type: "image/png" }), name: t("editor:workspace.clipboardImageName"), anchor: null });
  }, [importImage, notify, runImport]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const frameId = depsRef.current.activeFrameId;

      if (frameId === null || !FrameImagePasteTarget.isPaste(event)) {
        return;
      }

      event.preventDefault();
      void pasteImage(frameId);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pasteImage]);

  const importDropped = useCallback(async (inputs: readonly FileDropInput[], target: CanvasDropTarget | null): Promise<boolean> => {
    const classified = FileDropClassifier.classifyMany(FileDropClassifier.deduplicate(inputs));
    const importable = classified.length > 0 && classified.every((item) => item.classification === "svg" || (item.classification === "reference-image" && item.blob !== undefined));

    if (target === null || !importable) {
      return false;
    }

    for (const item of classified) {
      if (item.blob !== undefined && item.classification === "reference-image") {
        await importImage({ frameId: target.frameId, blob: item.blob, name: item.name, anchor: target.anchor });
        continue;
      }

      const source = FileDropNaming.importSourceOf(item);

      if (source !== null) {
        await runImport({ frameId: target.frameId, source, anchor: target.anchor });
      }
    }

    return true;
  }, [importImage, runImport]);

  return { importFromPicker, importDropped, pasteImage, importFile };
}
