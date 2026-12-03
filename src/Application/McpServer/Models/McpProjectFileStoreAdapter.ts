import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { McpProjectFileStore } from "../Interfaces/McpProjectFileStore";

export class McpProjectFileStoreAdapter implements McpProjectFileStore
{
  private readonly service: WorkspaceFileService;
  private readonly projectId: string;

  constructor(service: WorkspaceFileService)
  {
    this.service = service;
    this.projectId = service.currentProjectId();
  }

  async add(name: string, bytes: Uint8Array): Promise<WorkspaceFile>
  {
    const result = await this.service.add([{ name, bytes }], this.projectId);
    const file = result.added[0];

    if (file !== undefined) {
      return file;
    }

    if (result.rejected.length === 0) {
      throw new Error("Another project was opened in NoSVG meanwhile; nothing was added. Call again on the project you mean.");
    }

    throw new Error(result.rejected.join("; "));
  }
}
