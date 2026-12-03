import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { SaveDocumentResult } from "@/Application/Ports/Interfaces/SaveDocumentResult";
import type { PathScope } from "@/Application/Security/Interfaces/PathScope";
import { PathPolicy } from "@/Application/Security/Paths/PathPolicy";
import type { SaveState } from "@/Domain/Document/Interfaces/SaveState";
import { SaveStateMachine } from "@/Domain/Document/Models/SaveStateMachine";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";

import type { DocumentScopeConfig } from "../Interfaces/DocumentScopeConfig";
import type { DocumentSnapshot } from "../Interfaces/DocumentSnapshot";
import type { DocumentStoreOptions } from "../Interfaces/DocumentStoreOptions";
import type { DocumentStoreService } from "../Interfaces/DocumentStoreService";
import type { SaveOutcome } from "../Interfaces/SaveOutcome";

export class DocumentStore implements DocumentStoreService
{
  private readonly bridge: DocumentFilesPort;
  private readonly config: DocumentScopeConfig;
  private readonly options: DocumentStoreOptions;
  private readonly userSelectedFiles: Set<string>;
  private readonly userSelectedDirectories: Set<string>;
  private readonly canonicalPaths = new Map<DocumentId, string>();
  private readonly revisions = new Map<DocumentId, number>();
  private readonly saveStates = new Map<DocumentId, SaveState>();
  private readonly inFlight = new Set<DocumentId>();
  private readonly fingerprints = new Map<DocumentId, DocumentFingerprint>();

  constructor(bridge: DocumentFilesPort, config: DocumentScopeConfig, options: DocumentStoreOptions = {})
  {
    this.bridge = bridge;
    this.config = config;
    this.options = options;
    this.userSelectedFiles = new Set(config.userSelectedFiles);
    this.userSelectedDirectories = new Set(config.userSelectedDirectories);
  }

  async pickOpenDocument(): Promise<PickedPath | null>
  {
    const picked = await this.bridge.pickOpenDocument();

    if (picked !== null) {
      this.userSelectedFiles.add(picked.path);
    }

    return picked;
  }

  async openDocument(path: string): Promise<OpenedNoSvgDocument>
  {
    PathPolicy.authorizePath(path, this.scopes(), "document.read");
    const opened = await this.bridge.openDocument(path);

    if (this.options.index?.onOpened !== undefined) {
      try {
        await this.options.index.onOpened(opened);
      } catch (error) {
        console.warn("[nosvg] document index update after open failed:", DocumentStore.errorMessage(error));
      }
    }

    return opened;
  }

  async readSvgDocument(path: string): Promise<string>
  {
    PathPolicy.authorizePath(path, this.scopes(), "document.read_svg");

    if (this.bridge.readSvgDocument === undefined) {
      throw new Error("plain SVG reading is unavailable");
    }

    return this.bridge.readSvgDocument(path);
  }

  registerDocument(id: DocumentId, path: string | null, persistedRevision: number, fingerprint: DocumentFingerprint | null): void
  {
    this.canonicalPaths.set(id, path ?? "");
    this.revisions.set(id, persistedRevision);
    this.saveStates.set(id, SaveStateMachine.create(persistedRevision));

    if (fingerprint !== null) {
      this.fingerprints.set(id, fingerprint);
    } else {
      this.fingerprints.delete(id);
    }
  }

  noteEdit(id: DocumentId, currentRevision: number): void
  {
    this.revisions.set(id, currentRevision);
    this.saveStates.set(id, SaveStateMachine.markEdited(this.saveStateOf(id), currentRevision));

    if (this.canonicalPaths.get(id) !== "" && this.options.index?.onEdited !== undefined) {
      void this.options.index.onEdited(id, new Date().toISOString()).catch((error: unknown) => {
        console.warn("[nosvg] document index update after edit failed:", DocumentStore.errorMessage(error));
      });
    }
  }

  getFingerprint(id: DocumentId): DocumentFingerprint | null
  {
    return this.fingerprints.get(id) ?? null;
  }

  async saveDocument(snapshot: DocumentSnapshot): Promise<SaveOutcome>
  {
    const path = this.canonicalPaths.get(snapshot.id);

    if (path === undefined || path === "") {
      throw new Error("document has no saved path; use Save As first");
    }

    PathPolicy.authorizePath(path, this.scopes(), "document.write");

    return this.commit(snapshot.id, path, snapshot, this.fingerprints.get(snapshot.id) ?? null);
  }

  async saveAsDocument(snapshot: DocumentSnapshot, options?: { readonly suggestedName?: string; readonly suggestedDirectory?: string }): Promise<SaveOutcome | null>
  {
    const picked: PickedPath | null = await this.bridge.pickSaveDocument(options);

    if (picked === null) {
      return null;
    }

    this.userSelectedFiles.add(picked.path);
    const currentCanonical = this.canonicalPaths.get(snapshot.id);
    const expected = picked.path === currentCanonical ? (this.fingerprints.get(snapshot.id) ?? null) : null;
    const outcome = await this.commit(snapshot.id, picked.path, snapshot, expected);
    this.canonicalPaths.set(snapshot.id, outcome.path);

    return outcome;
  }

  canonicalPath(id: DocumentId): string | null
  {
    const path = this.canonicalPaths.get(id);

    return path === undefined || path === "" ? null : path;
  }

  getSaveState(id: DocumentId): SaveState
  {
    return this.saveStateOf(id);
  }

  private scopes(): PathScope[]
  {
    const scopes: PathScope[] = [];

    for (const root of this.userSelectedFiles) {
      scopes.push({ kind: "userSelectedFile", root });
    }

    for (const root of this.userSelectedDirectories) {
      scopes.push({ kind: "userSelectedDirectory", root });
    }

    for (const root of this.config.projectRoots) {
      scopes.push({ kind: "projectRoot", root });
    }

    return scopes;
  }

  private saveStateOf(id: DocumentId): SaveState
  {
    const state = this.saveStates.get(id);

    if (state === undefined) {
      throw new Error(`document ${id} is not registered with the document store`);
    }

    return state;
  }

  private currentRevisionOf(id: DocumentId, fallback: number): number
  {
    return this.revisions.get(id) ?? fallback;
  }

  private async commit(id: DocumentId, path: string, snapshot: DocumentSnapshot, expectedFingerprint: DocumentFingerprint | null): Promise<SaveOutcome>
  {
    if (this.inFlight.has(id)) {
      throw new Error("a save is already in progress for this document");
    }

    // beginSave runs first so a rejected overlapping save never clobbers current-revision tracking.
    const begun = SaveStateMachine.beginSave(this.saveStateOf(id), snapshot.revision);
    this.revisions.set(id, snapshot.revision);
    this.saveStates.set(id, begun);
    this.inFlight.add(id);

    try {
      const result: SaveDocumentResult = await this.bridge.saveDocument({
        path,
        revision: snapshot.revision,
        manifest: snapshot.manifest,
        artwork: snapshot.artwork,
        preview: snapshot.preview,
        references: snapshot.references,
        expectedFingerprint,
      });

      if (result.revision !== snapshot.revision) {
        throw new Error(`native save echoed revision ${result.revision} for captured revision ${snapshot.revision}`);
      }

      this.fingerprints.set(id, result.fingerprint);
      this.saveStates.set(id, SaveStateMachine.completeSave(this.saveStateOf(id), this.currentRevisionOf(id, snapshot.revision)));

      const outcome: SaveOutcome = {
        path: result.path,
        revision: result.revision,
        sizeBytes: result.sizeBytes,
      };

      if (this.options.recovery !== undefined) {
        try {
          await this.options.recovery.onPersisted(id, outcome, snapshot.manifest);
        } catch (error) {
          console.warn("[nosvg] recovery retirement after save failed:", DocumentStore.errorMessage(error));
        }
      }

      if (this.options.index?.onSaved !== undefined) {
        try {
          await this.options.index.onSaved(id, outcome.path, snapshot.manifest);
        } catch (error) {
          console.warn("[nosvg] document index update after save failed:", DocumentStore.errorMessage(error));
        }
      }

      return outcome;
    } catch (error) {
      this.saveStates.set(id, SaveStateMachine.failSave(this.saveStateOf(id), DocumentStore.errorMessage(error)));
      throw error;
    } finally {
      this.inFlight.delete(id);
    }
  }

  private static errorMessage(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
