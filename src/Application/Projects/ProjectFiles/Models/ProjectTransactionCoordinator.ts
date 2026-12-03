import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { ProjectIdentity } from "../Interfaces/ProjectIdentity";
import { FrameContentAdapter } from "./FrameContentAdapter";
import { ProjectHistory } from "./ProjectHistory";
import { ProjectRevisionStream } from "./ProjectRevisionStream";

export class ProjectTransactionCoordinator
{
  private project: ProjectFile;
  private revisionValue = 1;
  private bridgingSuspended = false;
  private readonly adapters = new Map<string, FrameContentAdapter>();
  private readonly bridgedEngineRevisions = new Map<string, number>();
  private readonly history = new ProjectHistory();
  private readonly stream = new ProjectRevisionStream();

  constructor(project: ProjectFile)
  {
    this.project = project;

    for (const frame of project.frames) {
      this.adapters.set(frame.id, new FrameContentAdapter(frame.content));
    }
  }

  get state(): ProjectFile
  {
    return this.project;
  }

  get revision(): number
  {
    return this.revisionValue;
  }

  get canUndo(): boolean
  {
    return this.history.canUndo;
  }

  get canRedo(): boolean
  {
    return this.history.canRedo;
  }

  subscribe(listener: (event: { readonly type: string; readonly revision: number }) => void): () => void
  {
    return this.stream.subscribe(listener);
  }

  commitMetadata(next: ProjectFile, summary: string, scope: string): number
  {
    const before = this.project;
    this.project = next;
    this.syncAdapters();
    this.revisionValue += 1;
    this.history.push({ after: next, before, id: crypto.randomUUID(), kind: "metadata", scope, summary });
    this.stream.emit({ revision: this.revisionValue, scope, summary, type: "project-revision" });

    return this.revisionValue;
  }

  noteFrameCommit(frameId: FrameId, summary: string): number
  {
    const engineRevision = this.adapterFor(frameId).engine.revision;
    const alreadyBridged = this.bridgedEngineRevisions.get(frameId) === engineRevision;

    if (this.bridgingSuspended || alreadyBridged) {
      return this.revisionValue;
    }

    this.bridgedEngineRevisions.set(frameId, engineRevision);
    this.syncFrameContent(frameId);
    this.revisionValue += 1;
    this.history.push({ frameId: frameId, id: crypto.randomUUID(), kind: "frame", scope: `frame:${frameId}`, summary });
    this.stream.emit({ revision: this.revisionValue, scope: `frame:${frameId}`, summary, type: "project-revision" });

    return this.revisionValue;
  }

  adapterFor(frameId: FrameId): FrameContentAdapter
  {
    const adapter = this.adapters.get(frameId);

    if (adapter === undefined) {
      throw new Error(`unknown frame '${frameId}'`);
    }

    return adapter;
  }

  rebind(identity: ProjectIdentity): void
  {
    this.project = { ...this.project, id: identity.id, name: identity.name, updatedAt: identity.updatedAt };
    this.history.rewriteSnapshots((snapshot) => ({ ...snapshot, id: identity.id, name: identity.name }));
    this.stream.emit({ revision: this.revisionValue, scope: "project.identity", summary: "Save As", type: "project-identity" });
  }

  undo(): void
  {
    const item = this.history.popUndo();

    if (item === undefined) {
      throw new Error("nothing to undo");
    }

    if (item.kind === "metadata") {
      this.project = item.before;
      this.syncAdapters();
    } else {
      this.bridgingSuspended = true;

      try {
        const engine = this.adapterFor(item.frameId as FrameId).engine;
        engine.undo();
        this.bridgedEngineRevisions.set(item.frameId, engine.revision);
        this.syncFrameContent(item.frameId as FrameId);
      } finally {
        this.bridgingSuspended = false;
      }
    }

    this.revisionValue += 1;
    this.stream.emit({ revision: this.revisionValue, scope: item.scope, summary: `Undo: ${item.summary}`, type: "project-revision" });
  }

  redo(): void
  {
    const item = this.history.popRedo();

    if (item === undefined) {
      throw new Error("nothing to redo");
    }

    if (item.kind === "metadata") {
      this.project = item.after;
      this.syncAdapters();
    } else {
      this.bridgingSuspended = true;

      try {
        const engine = this.adapterFor(item.frameId as FrameId).engine;
        engine.redo();
        this.bridgedEngineRevisions.set(item.frameId, engine.revision);
        this.syncFrameContent(item.frameId as FrameId);
      } finally {
        this.bridgingSuspended = false;
      }
    }

    this.revisionValue += 1;
    this.stream.emit({ revision: this.revisionValue, scope: item.scope, summary: `Redo: ${item.summary}`, type: "project-revision" });
  }

  // A metadata commit may rewrite frame content (resize); engines must adopt it or the next frame commit writes stale content back.
  private syncAdapters(): void
  {
    const seen = new Set<string>();

    for (const frame of this.project.frames) {
      seen.add(frame.id);
      const adapter = this.adapters.get(frame.id);

      if (adapter === undefined) {
        this.adapters.set(frame.id, new FrameContentAdapter(frame.content));
        continue;
      }

      if (adapter.sync(frame.content)) {
        this.bridgedEngineRevisions.set(frame.id, adapter.engine.revision);
      }
    }

    for (const frameId of [...this.adapters.keys()]) {
      if (!seen.has(frameId)) {
        this.adapters.delete(frameId);
        this.bridgedEngineRevisions.delete(frameId);
      }
    }
  }

  private syncFrameContent(frameId: FrameId): void
  {
    const adapter = this.adapterFor(frameId);
    const frame = this.project.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      return;
    }

    const content = adapter.toContent(frame.content);

    this.project = {
      ...this.project,
      frames: this.project.frames.map((candidate) => candidate.id === frameId ? { ...candidate, content } : candidate),
    };
  }
}
