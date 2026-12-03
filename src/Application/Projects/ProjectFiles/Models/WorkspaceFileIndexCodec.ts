import { WORKSPACE_FILE_ID_PATTERN, WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { WORKSPACE_FILE_INDEX_FIELDS } from "../Config/WorkspaceFileIndexConfig";
import { CanonicalJson } from "./CanonicalJson";

export class WorkspaceFileIndexCodec
{
  private static readonly SHA256 = /^[0-9a-f]{64}$/u;

  static encode(files: readonly WorkspaceFile[]): string | null
  {
    if (files.length === 0) {
      return null;
    }

    return CanonicalJson.stringify(files.map((file) => ({ id: file.id, name: file.name, type: file.mediaType, size: file.sizeBytes, sha256: file.sha256, addedAt: file.addedAt })));
  }

  static decode(text: string | null): WorkspaceFile[]
  {
    if (text === null) {
      return [];
    }

    const value = CanonicalJson.parse(text);

    if (!Array.isArray(value) || value.length > WORKSPACE_FILE_LIMITS.maxFiles) {
      throw new Error("files/index.json must list at most the project's file limit");
    }

    const files = value.map((entry: unknown) => WorkspaceFileIndexCodec.file(entry));
    const unique = (key: (file: WorkspaceFile) => string): boolean => new Set(files.map(key)).size === files.length;
    const total = files.reduce((sum, file) => sum + file.sizeBytes, 0);

    if (!unique((file) => file.id) || !unique((file) => file.name.toLowerCase()) || !unique((file) => file.sha256)) {
      throw new Error("files/index.json repeats a file id, name or content");
    }

    if (total > WORKSPACE_FILE_LIMITS.maxTotalBytes) {
      throw new Error("files/index.json exceeds the project's total file size");
    }

    return files;
  }

  private static file(entry: unknown): WorkspaceFile
  {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error("files/index.json entries must be objects");
    }

    const fields = entry as Readonly<Record<string, unknown>>;
    const { id, name, type: mediaType, size: sizeBytes, sha256, addedAt } = fields;
    const known = Object.keys(fields).every((key) => (WORKSPACE_FILE_INDEX_FIELDS as readonly string[]).includes(key));

    const valid = known
      && typeof id === "string" && WORKSPACE_FILE_ID_PATTERN.test(id)
      && typeof name === "string" && WorkspaceFileIndexCodec.isName(name)
      && typeof mediaType === "string" && WorkspaceFiles.typeOf({ mediaType }) !== undefined
      && WorkspaceFiles.typeOfName(name) === WorkspaceFiles.typeOf({ mediaType })
      && typeof sizeBytes === "number" && Number.isInteger(sizeBytes) && sizeBytes > 0 && sizeBytes <= WORKSPACE_FILE_LIMITS.maxFileBytes
      && typeof sha256 === "string" && WorkspaceFileIndexCodec.SHA256.test(sha256) && WorkspaceFiles.namesContent(id, sha256)
      && typeof addedAt === "string" && addedAt.length > 0;

    if (!valid) {
      throw new Error("files/index.json has an invalid file entry");
    }

    return { id, name, mediaType, sizeBytes, sha256, addedAt };
  }

  private static isName(name: string): boolean
  {
    const length = [...name].length;

    return length > 0 && length <= WORKSPACE_FILE_LIMITS.maxNameLength && name.trim() === name && !name.startsWith(".") && !/[/\\]|\p{Cc}/u.test(name);
  }
}
