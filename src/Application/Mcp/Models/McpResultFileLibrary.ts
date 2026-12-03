import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";
import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import { WorkspaceFileError } from "@/Domain/Project/Models/WorkspaceFileError";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import type { McpKeptFiles } from "../Interfaces/McpKeptFiles";
import type { McpReceivedFile } from "../Interfaces/McpReceivedFile";
import type { McpResultFileStore } from "../Interfaces/McpResultFileStore";

export class McpResultFileLibrary implements McpResultFileStore
{
  private readonly service: WorkspaceFileService;
  private readonly projectId: string;
  private readonly transcoder: PictureTranscoder;

  constructor(service: WorkspaceFileService, projectId: string, transcoder: PictureTranscoder)
  {
    this.service = service;
    this.projectId = projectId;
    this.transcoder = transcoder;
  }

  async keep(files: readonly McpReceivedFile[]): Promise<McpKeptFiles>
  {
    const converted = await Promise.all(files.map((file) => this.convertible(file)));
    const accepted = converted.filter((entry): entry is McpReceivedFile => typeof entry !== "string");
    const unreadable = converted.filter((entry): entry is string => typeof entry === "string");

    if (accepted.length === 0) {
      return { files: [], problems: unreadable };
    }

    try {
      const result = await this.service.addEach(accepted, this.projectId);
      const kept = result.files.filter((file) => file !== null).map((file) => ({ id: file.id, name: file.name, mediaType: file.mediaType }));
      const switched = kept.length === 0 && result.rejected.length === 0;

      return { files: kept, problems: [...unreadable, ...(switched ? ["another project was opened meanwhile"] : result.rejected)] };
    } catch (error) {
      if (error instanceof WorkspaceFileError) {
        return { files: [], problems: [...unreadable, error.message] };
      }

      throw error;
    }
  }

  private async convertible(file: McpReceivedFile): Promise<McpReceivedFile | string>
  {
    if (WorkspaceFiles.typeOfName(file.name) !== undefined) {
      return file;
    }

    try {
      return { name: `${WorkspaceFiles.stem(file.name)}.png`, bytes: await this.transcoder.toPng(file.bytes) };
    } catch {
      return `${file.name}: a picture NoSVG cannot read`;
    }
  }
}
