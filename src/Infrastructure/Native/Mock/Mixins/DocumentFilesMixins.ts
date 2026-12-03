import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import { SecurityError } from "@/Application/Errors/SecurityError";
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
import { PathPolicy } from "@/Application/Security/Paths/PathPolicy";
import type { StoredDocument } from "../Interfaces/StoredDocument";
import { MockDocumentStore } from "../Models/MockDocumentStore";
import { MockLayeredAssetValidator } from "../Models/MockLayeredAssetValidator";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const documentFilesMockMethods = {
  pickOpenDocument(this: MockNativeBridge): Promise<PickedPath | null>
  {
    this.calls.push("pickOpenDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const picked = this.nextOpenPick;

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return Promise.resolve(picked);
  },

  pickOpenSvg(this: MockNativeBridge): Promise<PickedPath | null>
  {
    this.calls.push("pickOpenSvg");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const picked = this.nextOpenPick;

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return Promise.resolve(picked);
  },

  pickSaveDocument(this: MockNativeBridge, _options?: SaveDocumentOptions): Promise<PickedPath | null>
  {
    this.calls.push("pickSaveDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const picked = this.nextSavePick;

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return Promise.resolve(picked);
  },

  pickSaveSvg(this: MockNativeBridge, options?: SaveDocumentOptions): Promise<PickedPath | null>
  {
    this.calls.push("pickSaveSvg");
    this.lastSvgSaveOptions = options ?? null;

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const picked = this.nextSvgSavePick;

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return Promise.resolve(picked);
  },

  pickSavePng(this: MockNativeBridge, _options?: SaveDocumentOptions): Promise<PickedPath | null>
  {
    this.calls.push("pickSavePng");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const picked = this.nextPngSavePick;

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return Promise.resolve(picked);
  },

  pickSaveLayeredAsset(this: MockNativeBridge, _kind: LayeredAssetKind, _options?: SaveDocumentOptions): Promise<PickedPath | null>
  {
    this.calls.push("pickSaveLayeredAsset");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const picked = this.nextLayeredSavePick;

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return Promise.resolve(picked);
  },

  registerKnownDocument(this: MockNativeBridge, path: string): Promise<PickedPath>
  {
    this.calls.push("registerKnownDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (this.files[path] === undefined || !path.toLowerCase().endsWith(".nosvg")) {
      return Promise.reject(SecurityError.pathOutsideScope("Mock native: indexed standalone document is not available.", "document.register_known", path));
    }

    this.userSelectedFiles.add(path);

    return Promise.resolve({ path });
  },

  registerDroppedFile(this: MockNativeBridge, path: string, kind: "nosvg" | "svg"): Promise<PickedPath>
  {
    this.calls.push("registerDroppedFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();

    if (this.files[path] === undefined || extension !== kind) {
      return Promise.reject(SecurityError.pathOutsideScope("Mock native: the dropped file is unavailable or has the wrong type.", "document.register_dropped", path));
    }

    this.userSelectedFiles.add(path);

    return Promise.resolve({ path });
  },

  readSvgDocument(this: MockNativeBridge, path: string): Promise<string>
  {
    this.calls.push("readSvgDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(path, this.effectiveScopes(), "document.read_svg");

      if (!resolved.toLowerCase().endsWith(".svg")) {
        return Promise.reject(new Error("Mock native: SVG import requires an .svg file."));
      }

      const content = this.files[resolved];

      if (content === undefined) {
        return Promise.reject(new Error("Mock native: dropped SVG is unavailable."));
      }

      return Promise.resolve(content);
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  listenForFileDrops(this: MockNativeBridge, listener: FileDropListener): Promise<() => void>
  {
    this.fileDropListeners.add(listener);

    return Promise.resolve(() => this.fileDropListeners.delete(listener));
  },

  emitFileDrop(this: MockNativeBridge, paths: readonly string[]): void
  {
    for (const listener of [...this.fileDropListeners]) {
      listener({ type: "drop", paths });
    }
  },

  revealInFolder(this: MockNativeBridge, path: string): Promise<void>
  {
    this.calls.push("revealInFolder");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(path, this.effectiveScopes(), "document.reveal_in_folder");

      if (!resolved.toLowerCase().endsWith(".nosvg") || this.files[resolved] === undefined) {
        return Promise.reject(new Error("Mock native: document to reveal must be an existing .nosvg file."));
      }

      return Promise.resolve();
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  openDocument(this: MockNativeBridge, path: string): Promise<OpenedNoSvgDocument>
  {
    this.calls.push("openDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(path, this.effectiveScopes(), "document.read");
      const content = this.files[resolved];

      if (content === undefined) {
        return Promise.reject(SecurityError.pathOutsideScope("Mock native: no document exists at the authorized path.", "document.open", path));
      }

      const stored = MockDocumentStore.decode(content);
      const opened = MockDocumentStore.open(stored, resolved);

      return Promise.resolve({ ...opened, fingerprint: MockDocumentStore.fingerprint(resolved, content) });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  saveDocument(this: MockNativeBridge, request: SaveDocumentRequest): Promise<SaveDocumentResult>
  {
    this.calls.push("saveDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(request.path, this.effectiveScopes(), "document.write");

      if (request.expectedFingerprint !== null && request.expectedFingerprint !== undefined) {
        const current = this.files[resolved];

        if (current === undefined) {
          return Promise.reject(new DocumentStoreError("target_missing", "the document's file was deleted or moved while it was open; save it to a new path with Save As"));
        }

        const currentFingerprint = MockDocumentStore.fingerprint(resolved, current);

        if (
          currentFingerprint.path !== request.expectedFingerprint.path
          || currentFingerprint.sha256 !== request.expectedFingerprint.sha256
        ) {
          return Promise.reject(
            new DocumentStoreError("external_conflict", "the file changed outside NoSVG", {
              conflictModifiedAt: currentFingerprint.modifiedAt,
              conflictSizeBytes: currentFingerprint.sizeBytes,
              conflictSha256: currentFingerprint.sha256,
            }),
          );
        }
      }

      const failure = this.nextSaveFailure;
      this.nextSaveFailure = null;

      if (failure !== undefined && failure !== null) {
        if (failure.stage === "before_temp") {
          return Promise.reject(failure.error ?? new DocumentStoreError("save_io", "mock: failed before temp"));
        }
      }

      const manifest = MockDocumentStore.validateSaveManifest(request.manifest, request.artwork);

      if (failure !== undefined && failure !== null) {
        if (failure.stage === "during_serialize" || failure.stage === "before_replace") {
          return Promise.reject(failure.error ?? new DocumentStoreError("save_io", `mock: failed ${failure.stage}`));
        }
      }

      const state: StoredDocument = {
        manifest,
        artwork: request.artwork,
        preview: request.preview,
        references: request.references,
      };

      const content = MockDocumentStore.encode(state);

      if (failure !== undefined && failure !== null) {
        if (failure.stage === "during_replace") {
          this.files = { ...this.files, [resolved]: content };

          return Promise.reject(failure.error ?? new DocumentStoreError("save_io", "mock: failed during replace"));
        }
      }

      this.files = { ...this.files, [resolved]: content };

      return Promise.resolve({
        path: resolved,
        sizeBytes: MockDocumentStore.byteLength(content),
        revision: request.revision,
        fingerprint: MockDocumentStore.fingerprint(resolved, content),
      });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  saveSvgDocument(this: MockNativeBridge, request: SaveSvgDocumentRequest): Promise<SaveSvgDocumentResult>
  {
    this.calls.push("saveSvgDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(request.path, this.effectiveScopes(), "document.write");

      if (!resolved.toLowerCase().endsWith(".svg")) {
        return Promise.reject(new Error("Mock native: SVG export requires an .svg file."));
      }

      if (request.svg.includes("data-nosvg-") || /<metadata(?:\s|>)/i.test(request.svg)) {
        return Promise.reject(new Error("Mock native: exported SVG contains private metadata."));
      }

      this.files = { ...this.files, [resolved]: request.svg };

      return Promise.resolve({ path: resolved, sizeBytes: MockDocumentStore.byteLength(request.svg) });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  savePngDocument(this: MockNativeBridge, request: SavePngDocumentRequest): Promise<SavePngDocumentResult>
  {
    this.calls.push("savePngDocument");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(request.path, this.effectiveScopes(), "document.write");

      if (!resolved.toLowerCase().endsWith(".png")) {
        return Promise.reject(new Error("Mock native: PNG export requires a .png file."));
      }

      this.binaryFiles = { ...this.binaryFiles, [resolved]: new Uint8Array(request.bytes) };

      return Promise.resolve({
        path: resolved,
        sizeBytes: request.bytes.byteLength,
      });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  saveLayeredAsset(this: MockNativeBridge, request: SaveLayeredAssetRequest): Promise<SaveLayeredAssetResult>
  {
    this.calls.push("saveLayeredAsset");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const resolved = PathPolicy.authorizePath(request.path, this.effectiveScopes(), "document.write");
      const failure = MockLayeredAssetValidator.rejection(resolved, request.kind, request.bytes);

      if (failure !== null) {
        return Promise.reject(new Error(failure));
      }

      this.binaryFiles = { ...this.binaryFiles, [resolved]: new Uint8Array(request.bytes) };

      return Promise.resolve({
        path: resolved,
        sizeBytes: request.bytes.byteLength,
      });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  putFile(this: MockNativeBridge, path: string, content: string): void
  {
    this.files = { ...this.files, [path]: content };
  },

  removeFile(this: MockNativeBridge, path: string): void
  {
    const next = { ...this.files };
    delete next[path];
    this.files = next;
  },

  readFile(this: MockNativeBridge, path: string): string | undefined
  {
    return this.files[path];
  },

  readBinaryFile(this: MockNativeBridge, path: string): Uint8Array | undefined
  {
    const bytes = this.binaryFiles[path];

    return bytes === undefined ? undefined : new Uint8Array(bytes);
  },

  dumpFiles(this: MockNativeBridge): Readonly<Record<string, string>>
  {
    return { ...this.files };
  },
};
