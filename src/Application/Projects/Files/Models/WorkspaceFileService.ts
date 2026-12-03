import type { StoredWorkspaceFile } from "@/Application/Ports/Interfaces/StoredWorkspaceFile";
import type { WorkspaceFilePort } from "@/Application/Ports/Interfaces/WorkspaceFilePort";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFileEdits } from "@/Domain/Project/Models/WorkspaceFileEdits";

import type { ProjectFileAccessor } from "../../ProjectFiles/Interfaces/ProjectFileAccessor";
import { WORKSPACE_FILE_HISTORY_SCOPE } from "../Config/WorkspaceFileHistoryConfig";
import type { WorkspaceFileAddResult } from "../Interfaces/WorkspaceFileAddResult";
import type { WorkspaceFileAlignedAddResult } from "../Interfaces/WorkspaceFileAlignedAddResult";
import type { WorkspaceFileUpload } from "../Interfaces/WorkspaceFileUpload";

export class WorkspaceFileService
{
  private readonly accessor: ProjectFileAccessor;
  private readonly port: WorkspaceFilePort;
  private readonly stored: (sha256s: readonly string[]) => void;

  constructor(accessor: ProjectFileAccessor, port: WorkspaceFilePort, stored: (sha256s: readonly string[]) => void = () => undefined)
  {
    this.accessor = accessor;
    this.port = port;
    this.stored = stored;
  }

  list(): readonly WorkspaceFile[]
  {
    return this.accessor.get().files;
  }

  async pick(): Promise<WorkspaceFileAddResult | null>
  {
    const projectId = this.accessor.get().id;
    const picked = await this.port.pickWorkspaceFiles();

    if (picked === null) {
      return null;
    }

    return this.commit(projectId, picked.files, picked.rejected);
  }

  async addDropped(paths: readonly string[]): Promise<WorkspaceFileAddResult>
  {
    const projectId = this.accessor.get().id;
    const dropped = await this.port.importDroppedWorkspaceFiles(paths);

    return this.commit(projectId, dropped.files, dropped.rejected);
  }

  currentProjectId(): string
  {
    return this.accessor.get().id;
  }

  async add(uploads: readonly WorkspaceFileUpload[], projectId: string = this.currentProjectId()): Promise<WorkspaceFileAddResult>
  {
    const { result } = await this.addAligned(uploads, projectId);

    return result;
  }

  async addEach(uploads: readonly WorkspaceFileUpload[], projectId: string = this.currentProjectId(), proceed: () => boolean = () => true): Promise<WorkspaceFileAlignedAddResult>
  {
    const { stored, result } = await this.addAligned(uploads, projectId, proceed);
    let next = 0;

    const files = stored.map((entry) => {
      if (entry === null) {
        return null;
      }

      const file = result.added[next] ?? null;

      next += 1;

      return file;
    });

    return { files, rejected: result.rejected };
  }

  private async addAligned(
    uploads: readonly WorkspaceFileUpload[],
    projectId: string = this.currentProjectId(),
    proceed: () => boolean = () => true,
  ): Promise<{ readonly stored: readonly (StoredWorkspaceFile | null)[]; readonly result: WorkspaceFileAddResult }>
  {
    const stored: (StoredWorkspaceFile | null)[] = [];
    const rejected: string[] = [];

    for (const upload of uploads) {
      try {
        stored.push(await this.port.importWorkspaceFile(upload.name, upload.bytes));
      } catch (error) {
        stored.push(null);
        rejected.push(error instanceof Error ? error.message : `${upload.name}: ${String(error)}`);
      }
    }

    const taken = stored.filter((entry): entry is StoredWorkspaceFile => entry !== null);

    if (!proceed()) {
      return { stored: stored.map(() => null), result: { added: [], rejected } };
    }

    return { stored, result: this.commit(projectId, taken, rejected) };
  }

  rename(id: string, name: string): void
  {
    this.accessor.update(WorkspaceFileEdits.rename(this.accessor.get(), id, name), `Rename file ${id}`, WORKSPACE_FILE_HISTORY_SCOPE);
  }

  remove(ids: readonly string[]): void
  {
    const project = this.accessor.get();
    const held = ids.filter((id) => project.files.some((file) => file.id === id));

    if (held.length === 0) {
      return;
    }

    this.accessor.update(WorkspaceFileEdits.remove(project, held), `Remove ${held.length === 1 ? `file ${held[0]}` : `${held.length} files`}`, WORKSPACE_FILE_HISTORY_SCOPE);
  }

  restore(files: readonly WorkspaceFile[]): void
  {
    const project = this.accessor.get();
    const restored = files.reduce((next, file) => WorkspaceFileEdits.restore(next, file), project);

    if (restored !== project) {
      this.accessor.update(restored, `Restore ${files.length === 1 ? `file ${files[0]?.id}` : `${files.length} files`}`, WORKSPACE_FILE_HISTORY_SCOPE);
    }
  }

  read(file: WorkspaceFile): Promise<Uint8Array>
  {
    return this.port.readWorkspaceFile(file.sha256);
  }

  saveCopy(file: WorkspaceFile): Promise<boolean>
  {
    return this.port.exportWorkspaceFile(file.sha256, file.name);
  }

  private commit(projectId: string, stored: readonly StoredWorkspaceFile[], rejected: readonly string[]): WorkspaceFileAddResult
  {
    const project = this.accessor.get();

    if (stored.length > 0) {
      this.stored(stored.map((file) => file.sha256));
    }

    if (project.id !== projectId || stored.length === 0) {
      return { added: [], rejected };
    }

    const incoming = stored.map((file) => ({ name: file.name, mediaType: file.mediaType, sizeBytes: file.size, sha256: file.sha256 }));
    const addition = WorkspaceFileEdits.add(project, incoming, new Date().toISOString());

    if (addition.project.files.length !== project.files.length) {
      this.accessor.update(addition.project, `Add ${stored.length} file(s)`, WORKSPACE_FILE_HISTORY_SCOPE);
    }

    return { added: addition.files, rejected };
  }
}
