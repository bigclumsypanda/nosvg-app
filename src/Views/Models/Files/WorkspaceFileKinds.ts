import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

export class WorkspaceFileKinds
{
  static key(file: Pick<WorkspaceFile, "mediaType">): string
  {
    return `files.kinds.${WorkspaceFiles.typeOf(file)?.kind ?? "document"}`;
  }
}
