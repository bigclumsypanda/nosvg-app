import { WORKSPACE_FILE_ID_PATTERN, WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";

import type { ChatToolFile } from "../Interfaces/ChatToolFile";

export class ChatToolFileList
{
  static parse(value: unknown): readonly ChatToolFile[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.flatMap((entry) => ChatToolFileList.entry(entry)).slice(0, WORKSPACE_FILE_LIMITS.maxFiles);
  }

  private static entry(value: unknown): ChatToolFile[]
  {
    if (typeof value !== "object" || value === null) {
      return [];
    }

    const { id, name, mediaType } = value as Record<string, unknown>;

    if (typeof id !== "string" || !WORKSPACE_FILE_ID_PATTERN.test(id) || typeof name !== "string" || typeof mediaType !== "string") {
      return [];
    }

    return [{ id, name: name.slice(0, WORKSPACE_FILE_LIMITS.maxNameLength), mediaType: mediaType.slice(0, 64) }];
  }
}
