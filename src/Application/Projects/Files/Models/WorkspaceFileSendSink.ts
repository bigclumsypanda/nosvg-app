import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { PendingWorkspaceFileUpload } from "../Interfaces/PendingWorkspaceFileUpload";
import type { WorkspaceFileAlignedAddResult } from "../Interfaces/WorkspaceFileAlignedAddResult";
import type { WorkspaceFileSink } from "../Interfaces/WorkspaceFileSink";
import type { WorkspaceFileUpload } from "../Interfaces/WorkspaceFileUpload";
import type { WorkspaceFileService } from "./WorkspaceFileService";

export class WorkspaceFileSendSink implements WorkspaceFileSink
{
  private readonly service: WorkspaceFileService;
  private readonly refused: (reasons: readonly string[]) => void;

  constructor(service: WorkspaceFileService, refused: (reasons: readonly string[]) => void)
  {
    this.service = service;
    this.refused = refused;
  }

  async add(uploads: readonly PendingWorkspaceFileUpload[]): Promise<readonly (WorkspaceFile | null)[]>
  {
    const read = await Promise.allSettled(uploads.map((upload) => upload.bytes));
    const readable: WorkspaceFileUpload[] = [];
    const reasons: string[] = [];

    read.forEach((outcome, index) => {
      const name = uploads[index]?.name ?? "";

      if (outcome.status === "fulfilled") {
        readable.push({ name, bytes: outcome.value });
      } else {
        reasons.push(`${name}: could not be read`);
      }
    });

    const added = await this.addReadable(readable);
    const files = WorkspaceFileSendSink.align(read, added.files);

    reasons.push(...added.rejected);

    if (files.includes(null)) {
      this.refused(reasons.length > 0 ? reasons : uploads.map((upload) => upload.name));
    }

    return files;
  }

  private async addReadable(readable: readonly WorkspaceFileUpload[]): Promise<WorkspaceFileAlignedAddResult>
  {
    if (readable.length === 0) {
      return { files: [], rejected: [] };
    }

    try {
      return await this.service.addEach(readable);
    } catch (error) {
      return { files: readable.map(() => null), rejected: [error instanceof Error ? error.message : String(error)] };
    }
  }

  private static align(read: readonly PromiseSettledResult<Uint8Array>[], added: readonly (WorkspaceFile | null)[]): readonly (WorkspaceFile | null)[]
  {
    let next = 0;

    return read.map((outcome) => {
      if (outcome.status === "rejected") {
        return null;
      }

      const file = added[next] ?? null;

      next += 1;

      return file;
    });
  }
}
