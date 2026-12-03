import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { DocumentStoreService } from "@/Application/Documents/Interfaces/DocumentStoreService";
import type { SaveOutcome } from "@/Application/Documents/Interfaces/SaveOutcome";
import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { SaveState } from "@/Domain/Document/Interfaces/SaveState";
import { SaveStateMachine } from "@/Domain/Document/Models/SaveStateMachine";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { OpenProjectFileService } from "../Interfaces/OpenProjectFileService";
import { ProjectFileIndexPayload } from "./ProjectFileIndexPayload";

export class ProjectFrameStoreAdapter implements DocumentStoreService
{
  private readonly service: OpenProjectFileService;
  private readonly port: ProjectFilePort;
  private readonly frameId: FrameId;
  private readonly indexSink?: DocumentIndexSink;
  private saveStateValue: SaveState;

  constructor(service: OpenProjectFileService, port: ProjectFilePort, frameId: FrameId, persistedRevision: number, indexSink?: DocumentIndexSink)
  {
    this.service = service;
    this.port = port;
    this.frameId = frameId;
    this.indexSink = indexSink;
    this.saveStateValue = SaveStateMachine.create(persistedRevision);
  }

  pickOpenDocument(): Promise<PickedPath | null>
  {
    return this.port.pickOpenProjectFile();
  }

  openDocument(): Promise<OpenedNoSvgDocument>
  {
    return Promise.reject(new Error("frame sessions open through the project file service"));
  }

  readSvgDocument(): Promise<string>
  {
    return Promise.reject(new Error("plain SVG reading is unavailable on frame sessions"));
  }

  registerDocument(_id: DocumentId, _path: string | null, persistedRevision: number): void
  {
    this.saveStateValue = SaveStateMachine.create(persistedRevision);
  }

  inheritProjectDirty(): void
  {
    this.saveStateValue = SaveStateMachine.markEdited(SaveStateMachine.create(this.service.persistedRevision), this.service.revision);
  }

  noteEdit(): void
  {
    const coordinator = this.service.coordinator();

    if (coordinator !== null) {
      coordinator.noteFrameCommit(this.frameId, "Frame edit");
    }

    this.saveStateValue = SaveStateMachine.markEdited(this.saveStateValue, this.service.revision);
    ProjectFrameStoreAdapter.notify(this.indexSink?.onEdited?.(this.rowId(), new Date().toISOString()));
  }

  getFingerprint(): DocumentFingerprint | null
  {
    return null;
  }

  async saveDocument(): Promise<SaveOutcome>
  {
    const begun = SaveStateMachine.beginSave(this.saveStateValue, this.service.revision);
    this.saveStateValue = begun;

    try {
      const outcome = await this.service.saveProject();
      this.saveStateValue = SaveStateMachine.completeSave(this.saveStateValue, this.service.revision);
      await this.notifySaved(outcome.path);

      return { path: outcome.path, revision: outcome.revision, sizeBytes: 0 };
    } catch (error) {
      this.saveStateValue = SaveStateMachine.failSave(this.saveStateValue, error instanceof Error ? error.message : String(error));
      throw error;
    }
  }

  async saveAsDocument(_snapshot: DocumentSnapshot, _options?: { readonly suggestedName?: string }): Promise<SaveOutcome | null>
  {
    let outcome: { readonly path: string; readonly revision: number } | null;
    const projectName = this.service.current()?.name;

    try {
      outcome = await this.service.saveProjectAs({ suggestedName: _options?.suggestedName ?? projectName });
    } catch (error) {
      this.saveStateValue = SaveStateMachine.failSave(this.saveStateValue, error instanceof Error ? error.message : String(error));
      throw error;
    }

    if (outcome === null) {
      return null;
    }

    this.saveStateValue = SaveStateMachine.completeSave(SaveStateMachine.beginSave(this.saveStateValue, this.service.revision), this.service.revision);
    await this.notifySaved(outcome.path);

    return { path: outcome.path, revision: outcome.revision, sizeBytes: 0 };
  }

  canonicalPath(): string | null
  {
    return this.service.canonicalPath();
  }

  getSaveState(): SaveState
  {
    return this.saveStateValue;
  }

  private rowId(): DocumentId
  {
    const current = this.service.current();

    if (current === null) {
      throw new Error("no open project");
    }

    return ProjectFileIndexPayload.rowId(current);
  }

  private async notifySaved(path: string): Promise<void>
  {
    const current = this.service.current();

    if (current === null) {
      return;
    }

    try {
      await this.indexSink?.onSaved?.(ProjectFileIndexPayload.rowId(current), path, ProjectFileIndexPayload.savedManifest(current, this.frameId));
    } catch (error) {
      console.warn("[nosvg] project index update failed:", error instanceof Error ? error.message : String(error));
    }
  }

  private static notify(pending: Promise<void> | undefined): void
  {
    if (pending === undefined) {
      return;
    }

    pending.catch((error: unknown) => {
      console.warn("[nosvg] project index update failed:", error instanceof Error ? error.message : String(error));
    });
  }
}
