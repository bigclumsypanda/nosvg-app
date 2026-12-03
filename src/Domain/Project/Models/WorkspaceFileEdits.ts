import { WORKSPACE_FILE_LIMITS } from "../Config/WorkspaceFileConfig";
import type { NewWorkspaceFile } from "../Interfaces/NewWorkspaceFile";
import type { ProjectFile } from "../Interfaces/ProjectFile";
import type { WorkspaceFile } from "../Interfaces/WorkspaceFile";
import type { WorkspaceFileAddition } from "../Interfaces/WorkspaceFileAddition";
import { WorkspaceFileError } from "./WorkspaceFileError";
import { WorkspaceFiles } from "./WorkspaceFiles";

export class WorkspaceFileEdits
{
  static add(project: ProjectFile, incoming: readonly NewWorkspaceFile[], now: string): WorkspaceFileAddition
  {
    const files = [...project.files];
    const result: WorkspaceFile[] = [];

    for (const entry of incoming) {
      const held = files.find((file) => file.sha256 === entry.sha256);

      if (held !== undefined) {
        result.push(held);

        continue;
      }

      if (entry.sizeBytes > WORKSPACE_FILE_LIMITS.maxFileBytes) {
        throw new WorkspaceFileError(`${entry.name} is larger than ${WorkspaceFileEdits.megabytes(WORKSPACE_FILE_LIMITS.maxFileBytes)}.`);
      }

      const file: WorkspaceFile = {
        id: WorkspaceFiles.idFor(files, entry.sha256),
        name: WorkspaceFiles.uniqueName(files, WorkspaceFileEdits.cleanName(entry)),
        mediaType: entry.mediaType,
        sizeBytes: entry.sizeBytes,
        sha256: entry.sha256,
        addedAt: now,
      };

      files.push(file);
      result.push(file);
    }

    WorkspaceFileEdits.assertWithinLimits(files);

    return { project: { ...project, files }, files: result };
  }

  static rename(project: ProjectFile, id: string, requested: string): ProjectFile
  {
    const file = project.files.find((entry) => entry.id === id);

    if (file === undefined) {
      throw new WorkspaceFileError(`No file \`${id}\` in this project.`);
    }

    const name = WorkspaceFileEdits.renamed(file, requested);

    if (WorkspaceFiles.isTaken(project.files, name, id)) {
      throw new WorkspaceFileError(`Another file is called ${name}.`);
    }

    return { ...project, files: project.files.map((entry) => (entry.id === id ? { ...entry, name } : entry)) };
  }

  static remove(project: ProjectFile, ids: readonly string[]): ProjectFile
  {
    return { ...project, files: project.files.filter((file) => !ids.includes(file.id)) };
  }

  static restore(project: ProjectFile, file: WorkspaceFile): ProjectFile
  {
    if (project.files.some((entry) => entry.sha256 === file.sha256 || entry.id === file.id)) {
      return project;
    }

    const files = [...project.files, { ...file, name: WorkspaceFiles.uniqueName(project.files, file.name) }];

    WorkspaceFileEdits.assertWithinLimits(files);

    return { ...project, files };
  }

  private static renamed(file: WorkspaceFile, requested: string): string
  {
    const trimmed = requested.trim();
    const type = WorkspaceFiles.typeOf(file);
    const named = WorkspaceFiles.typeOfName(trimmed);

    if (trimmed.length === 0 || trimmed.startsWith(".") || /[/\\]|\p{Cc}/u.test(trimmed)) {
      throw new WorkspaceFileError("A file needs a name without slashes, and not starting with a dot.");
    }

    if (named !== undefined && named !== type) {
      throw new WorkspaceFileError(`Keep the .${type?.extension ?? ""} extension: the file stays what it is.`);
    }

    const name = named === undefined ? `${trimmed}.${WorkspaceFiles.extension(file.name) ?? type?.extension ?? ""}` : trimmed;

    if ([...name].length > WORKSPACE_FILE_LIMITS.maxNameLength) {
      throw new WorkspaceFileError(`A file name has at most ${WORKSPACE_FILE_LIMITS.maxNameLength} characters.`);
    }

    return name;
  }

  private static cleanName(entry: NewWorkspaceFile): string
  {
    const type = WorkspaceFiles.typeOf(entry);
    const trimmed = entry.name.trim().replace(/^\.+/u, "") || "file";
    const named = WorkspaceFiles.typeOfName(trimmed) === type ? trimmed : `${trimmed}.${type?.extension ?? "bin"}`;
    const characters = [...named];

    if (characters.length <= WORKSPACE_FILE_LIMITS.maxNameLength) {
      return named;
    }

    const extension = `.${WorkspaceFiles.extension(named) ?? ""}`;

    return `${characters.slice(0, WORKSPACE_FILE_LIMITS.maxNameLength - extension.length).join("")}${extension}`;
  }

  private static assertWithinLimits(files: readonly WorkspaceFile[]): void
  {
    if (files.length > WORKSPACE_FILE_LIMITS.maxFiles) {
      throw new WorkspaceFileError(`A project holds at most ${WORKSPACE_FILE_LIMITS.maxFiles} files.`);
    }

    const total = files.reduce((sum, file) => sum + file.sizeBytes, 0);

    if (total > WORKSPACE_FILE_LIMITS.maxTotalBytes) {
      throw new WorkspaceFileError(`A project holds at most ${WorkspaceFileEdits.megabytes(WORKSPACE_FILE_LIMITS.maxTotalBytes)} of files.`);
    }
  }

  private static megabytes(bytes: number): string
  {
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }
}
