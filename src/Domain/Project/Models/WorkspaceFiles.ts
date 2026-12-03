import { WORKSPACE_FILE_ID_DIGEST_CHARS, WORKSPACE_FILE_ID_PREFIX, WORKSPACE_FILE_LIMITS, WORKSPACE_FILE_TYPES } from "../Config/WorkspaceFileConfig";
import type { ProjectFile } from "../Interfaces/ProjectFile";
import type { WorkspaceFile } from "../Interfaces/WorkspaceFile";
import type { WorkspaceFileType } from "../Interfaces/WorkspaceFileType";

export class WorkspaceFiles
{
  static resolve(project: ProjectFile, reference: string): WorkspaceFile | undefined
  {
    const trimmed = reference.trim();
    const name = trimmed.toLowerCase();

    return project.files.find((file) => file.id === trimmed) ?? project.files.find((file) => file.name.toLowerCase() === name);
  }

  static typeOfName(name: string): WorkspaceFileType | undefined
  {
    const extension = WorkspaceFiles.extension(name);

    return extension === null ? undefined : WORKSPACE_FILE_TYPES.find((type) => type.extension === extension || type.aliases.includes(extension));
  }

  static typeOf(file: Pick<WorkspaceFile, "mediaType">): WorkspaceFileType | undefined
  {
    return WORKSPACE_FILE_TYPES.find((type) => type.mediaType === file.mediaType);
  }

  static isImage(file: Pick<WorkspaceFile, "mediaType">): boolean
  {
    return WorkspaceFiles.typeOf(file)?.kind === "image";
  }

  static isVector(file: Pick<WorkspaceFile, "mediaType">): boolean
  {
    return WorkspaceFiles.typeOf(file)?.kind === "vector";
  }

  static extensions(): readonly string[]
  {
    return WORKSPACE_FILE_TYPES.flatMap((type) => [type.extension, ...type.aliases]);
  }

  static totalBytes(project: ProjectFile): number
  {
    return project.files.reduce((sum, file) => sum + file.sizeBytes, 0);
  }

  static idFor(files: readonly WorkspaceFile[], sha256: string): string
  {
    let length = WORKSPACE_FILE_ID_DIGEST_CHARS;
    let id = `${WORKSPACE_FILE_ID_PREFIX}${sha256.slice(0, length)}`;

    while (length < sha256.length && files.some((file) => file.id === id)) {
      length += 1;
      id = `${WORKSPACE_FILE_ID_PREFIX}${sha256.slice(0, length)}`;
    }

    return id;
  }

  static namesContent(id: string, sha256: string): boolean
  {
    return id.startsWith(WORKSPACE_FILE_ID_PREFIX) && sha256.startsWith(id.slice(WORKSPACE_FILE_ID_PREFIX.length));
  }

  static uniqueName(files: readonly WorkspaceFile[], name: string): string
  {
    const dot = name.lastIndexOf(".");
    const stem = dot <= 0 ? name : name.slice(0, dot);
    const extension = dot <= 0 ? "" : name.slice(dot);
    let candidate = name;
    let number = 2;

    while (WorkspaceFiles.isTaken(files, candidate)) {
      candidate = WorkspaceFiles.fitName(stem, ` (${number})`, extension);
      number += 1;
    }

    return candidate;
  }

  private static fitName(stem: string, suffix: string, extension: string): string
  {
    const room = WORKSPACE_FILE_LIMITS.maxNameLength - [...suffix].length - [...extension].length;

    return `${[...stem].slice(0, Math.max(room, 1)).join("")}${suffix}${extension}`;
  }

  static isTaken(files: readonly WorkspaceFile[], name: string, except?: string): boolean
  {
    const key = name.trim().toLowerCase();

    return files.some((file) => file.id !== except && file.name.toLowerCase() === key);
  }

  static extension(name: string): string | null
  {
    const dot = name.lastIndexOf(".");

    return dot <= 0 || dot === name.length - 1 ? null : name.slice(dot + 1).toLowerCase();
  }

  static stem(name: string): string
  {
    return WorkspaceFiles.extension(name) === null ? name : name.slice(0, name.lastIndexOf("."));
  }
}
