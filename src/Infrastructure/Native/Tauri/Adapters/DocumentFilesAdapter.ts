import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";

import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { SaveDocumentOptions } from "@/Application/Ports/Interfaces/SaveDocumentOptions";
import type { SaveDocumentRequest } from "@/Application/Ports/Interfaces/SaveDocumentRequest";
import type { SaveDocumentResult } from "@/Application/Ports/Interfaces/SaveDocumentResult";
import type { SaveLayeredAssetRequest } from "@/Application/Ports/Interfaces/SaveLayeredAssetRequest";
import type { SaveLayeredAssetResult } from "@/Application/Ports/Interfaces/SaveLayeredAssetResult";
import type { SavePngDocumentRequest } from "@/Application/Ports/Interfaces/SavePngDocumentRequest";
import type { SavePngDocumentResult } from "@/Application/Ports/Interfaces/SavePngDocumentResult";
import type { SaveSvgDocumentRequest } from "@/Application/Ports/Interfaces/SaveSvgDocumentRequest";
import type { SaveSvgDocumentResult } from "@/Application/Ports/Interfaces/SaveSvgDocumentResult";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";
import type { LayeredAssetKind } from "@/Application/Ports/Types/LayeredAssetKind";

import type { DocumentFilesAdapterPort } from "../Interfaces/DocumentFilesAdapterPort";
import { BinaryPayload } from "../Models/BinaryPayload";

export class DocumentFilesAdapter
{
  static create(): DocumentFilesAdapterPort
  {
    return {
      async pickOpenDocument(): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("document.pick_open");
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async pickOpenSvg(): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("document.pick_open_svg");
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async pickSaveDocument(options?: SaveDocumentOptions): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("document.pick_save", {
            request: {
              suggestedName: options?.suggestedName ?? null,
              suggestedDirectory: options?.suggestedDirectory ?? null,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async pickSaveSvg(options?: SaveDocumentOptions): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("document.pick_save_svg", {
            request: {
              suggestedName: options?.suggestedName ?? null,
              suggestedDirectory: options?.suggestedDirectory ?? null,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async pickSavePng(options?: SaveDocumentOptions): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("document.pick_save_png", {
            request: {
              suggestedName: options?.suggestedName ?? null,
              suggestedDirectory: options?.suggestedDirectory ?? null,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async pickSaveLayeredAsset(kind: LayeredAssetKind, options?: SaveDocumentOptions): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("document.pick_save_layered_asset", {
            request: {
              kind,
              suggestedName: options?.suggestedName ?? null,
              suggestedDirectory: options?.suggestedDirectory ?? null,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async registerKnownDocument(path: string): Promise<PickedPath>
      {
        try {
          return await invoke<PickedPath>("document.register_known", { request: { path } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async registerDroppedFile(path: string, kind: "nosvg" | "svg"): Promise<PickedPath>
      {
        try {
          return await invoke<PickedPath>("document.register_dropped", {
            request: { path, kind },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async readSvgDocument(path: string): Promise<string>
      {
        try {
          return await invoke<string>("document.read_svg", { request: { path } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async listenForFileDrops(listener: FileDropListener): Promise<() => void>
      {
        const webview = getCurrentWebview();

        return webview.onDragDropEvent((event) => {
          const payload = event.payload;

          if (payload.type === "drop") {
            const scale = window.devicePixelRatio || 1;
            listener({ type: "drop", paths: payload.paths, position: { x: payload.position.x / scale, y: payload.position.y / scale } });

            return;
          }

          listener({
            type: payload.type,
            paths: "paths" in payload ? payload.paths : [],
          });
        });
      },

      async revealInFolder(path: string): Promise<void>
      {
        try {
          await invoke<void>("document.reveal_in_folder", { request: { path } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async openDocument(path: string): Promise<OpenedNoSvgDocument>
      {
        try {
          const opened = await invoke<OpenedNoSvgDocument>("document.open", {
            request: { path },
          });

          try {
            return DocumentFilesAdapter.toBridgeDocument(opened);
          } catch (error) {
            throw new DocumentStoreError("invalid_archive", error instanceof Error ? error.message : String(error));
          }
        } catch (error) {
          if (error instanceof DocumentStoreError) {
            throw error;
          }

          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async saveDocument(request: SaveDocumentRequest): Promise<SaveDocumentResult>
      {
        try {
          return await invoke<SaveDocumentResult>("document.save", {
            request: {
              path: request.path,
              revision: request.revision,
              manifest: request.manifest,
              artwork: request.artwork,
              preview: BinaryPayload.toArray(request.preview),
              references: BinaryPayload.toArrayMap(request.references),
              expectedFingerprint: request.expectedFingerprint,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async saveSvgDocument(request: SaveSvgDocumentRequest): Promise<SaveSvgDocumentResult>
      {
        try {
          return await invoke<SaveSvgDocumentResult>("document.save_svg", {
            request: { path: request.path, svg: request.svg },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async savePngDocument(request: SavePngDocumentRequest): Promise<SavePngDocumentResult>
      {
        try {
          return await invoke<SavePngDocumentResult>("document.save_png", {
            request: { path: request.path, payload: BinaryPayload.toBase64(request.bytes) },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async saveLayeredAsset(request: SaveLayeredAssetRequest): Promise<SaveLayeredAssetResult>
      {
        try {
          return await invoke<SaveLayeredAssetResult>("document.save_layered_asset", {
            request: { path: request.path, kind: request.kind, payload: BinaryPayload.toBase64(request.bytes) },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    } satisfies DocumentFilesAdapterPort;
  }

  private static toBridgeDocument(opened: OpenedNoSvgDocument): OpenedNoSvgDocument
  {
    return {
      ...opened,
      document: {
        ...opened.document,
        manifest: opened.document.manifest ?? null,
        artwork: opened.document.artwork ?? null,
        preview: BinaryPayload.toBytes(opened.document.preview),
        references: BinaryPayload.toBytesMap(opened.document.references),
      },
    };
  }
}
