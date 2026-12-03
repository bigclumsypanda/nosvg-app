import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { SaveDocumentOptions } from "@/Application/Ports/Interfaces/SaveDocumentOptions";
import type { SaveLayeredAssetRequest } from "@/Application/Ports/Interfaces/SaveLayeredAssetRequest";
import type { SaveLayeredAssetResult } from "@/Application/Ports/Interfaces/SaveLayeredAssetResult";
import type { SavePngDocumentRequest } from "@/Application/Ports/Interfaces/SavePngDocumentRequest";
import type { SavePngDocumentResult } from "@/Application/Ports/Interfaces/SavePngDocumentResult";
import type { SaveSvgDocumentRequest } from "@/Application/Ports/Interfaces/SaveSvgDocumentRequest";
import type { SaveSvgDocumentResult } from "@/Application/Ports/Interfaces/SaveSvgDocumentResult";
import type { DroppedDocumentKind } from "@/Application/Ports/Types/DroppedDocumentKind";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";
import type { LayeredAssetKind } from "@/Application/Ports/Types/LayeredAssetKind";

export interface DocumentFilesAdapterPort extends DocumentFilesPort
{
  pickOpenSvg(): Promise<PickedPath | null>;
  pickSaveSvg(options?: SaveDocumentOptions): Promise<PickedPath | null>;
  pickSavePng(options?: SaveDocumentOptions): Promise<PickedPath | null>;
  pickSaveLayeredAsset(kind: LayeredAssetKind, options?: SaveDocumentOptions): Promise<PickedPath | null>;
  registerKnownDocument(path: string): Promise<PickedPath>;
  registerDroppedFile(path: string, kind: DroppedDocumentKind): Promise<PickedPath>;
  readSvgDocument(path: string): Promise<string>;
  revealInFolder(path: string): Promise<void>;
  saveSvgDocument(request: SaveSvgDocumentRequest): Promise<SaveSvgDocumentResult>;
  savePngDocument(request: SavePngDocumentRequest): Promise<SavePngDocumentResult>;
  saveLayeredAsset(request: SaveLayeredAssetRequest): Promise<SaveLayeredAssetResult>;
  listenForFileDrops(listener: FileDropListener): Promise<() => void>;
}
