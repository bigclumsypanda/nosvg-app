import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { PROJECT_FILE_TOOL_CONFIG } from "../Config/ProjectFileToolConfig";
import type { ProjectFileToolDependencies } from "../Interfaces/ProjectFileToolDependencies";
import { MagnifiedPictureOutcome } from "../Models/MagnifiedPictureOutcome";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import type { NoSvgToolInput } from "../Types/NoSvgToolInput";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class ProjectFileReadHandlers
{
  static list(dependencies: ProjectFileToolDependencies, input: NoSvgToolInput): NoSvgToolOutcome
  {
    const query = typeof input["query"] === "string" ? input["query"].trim().toLowerCase() : "";
    const kind = typeof input["kind"] === "string" ? input["kind"] : null;
    const offset = typeof input["offset"] === "number" ? Math.max(0, Math.floor(input["offset"])) : 0;
    const limit = Math.min(typeof input["limit"] === "number" ? Math.floor(input["limit"]) : PROJECT_FILE_TOOL_CONFIG.listDefaultLimit, PROJECT_FILE_TOOL_CONFIG.listMaxLimit);

    const matching = dependencies.files().filter((file) => {
      const named = query.length === 0 || file.name.toLowerCase().includes(query);
      const typed = kind === null || WorkspaceFiles.typeOf(file)?.kind === kind;

      return named && typed;
    });

    const page = matching.slice(offset, offset + limit);
    const nextOffset = offset + page.length < matching.length ? offset + page.length : null;

    return {
      ok: true,
      summary: `${matching.length} project file(s)`,
      data: { total: matching.length, offset, files: page.map((file) => ProjectFileReadHandlers.describe(file)), nextOffset },
    };
  }

  static async read(dependencies: ProjectFileToolDependencies, input: NoSvgToolInput): Promise<NoSvgToolOutcome>
  {
    const file = ProjectFileReadHandlers.find(dependencies, String(input["file"]));

    if ("error" in file) {
      return { ok: false, error: file.error };
    }

    const part = typeof input["part"] === "number" ? input["part"] : 1;
    const magnifier = MagnifierArguments.request(input);

    try {
      if (magnifier !== null) {
        return MagnifiedPictureOutcome.create(file.name, ProjectFileReadHandlers.describe(file), await dependencies.reader.magnify(file, magnifier));
      }

      const reading = await dependencies.reader.read(file, part);
      const details = ProjectFileReadHandlers.describe(file);

      if (reading.kind === "image") {
        const image = { mediaType: reading.mediaType, dataBase64: reading.dataBase64 };

        return { ok: true, summary: `picture ${file.name}`, data: { ...details, width: reading.width, height: reading.height, image } };
      }

      if (reading.kind === "vector") {
        const image = { mediaType: reading.mediaType, dataBase64: reading.dataBase64 };

        return { ok: true, summary: `SVG ${file.name}`, data: { ...details, width: reading.width, height: reading.height, svg: reading.svg, truncated: reading.truncated, image } };
      }

      const next = reading.part < reading.parts ? `; read part ${reading.part + 1} next` : "";

      return { ok: true, summary: `document ${file.name}, part ${reading.part} of ${reading.parts}${next}`, data: { ...details, part: reading.part, parts: reading.parts, text: reading.text } };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  static find(dependencies: ProjectFileToolDependencies, reference: string): WorkspaceFile | { readonly error: string }
  {
    const files = dependencies.files();
    const trimmed = reference.trim();
    const name = trimmed.toLowerCase();
    const file = files.find((entry) => entry.id === trimmed) ?? files.find((entry) => entry.name.toLowerCase() === name);

    if (file !== undefined) {
      return file;
    }

    if (files.length === 0) {
      return { error: "the project has no files" };
    }

    const stem = WorkspaceFiles.stem(name);
    const close = files.filter((entry) => entry.name.toLowerCase().includes(stem)).slice(0, PROJECT_FILE_TOOL_CONFIG.suggestions);
    const named = (close.length > 0 ? close : files.slice(0, PROJECT_FILE_TOOL_CONFIG.suggestions)).map((entry) => `${entry.name} (${entry.id})`);

    return { error: `no project file '${reference}'; files: ${named.join(", ")}` };
  }

  static describe(file: WorkspaceFile): Record<string, unknown>
  {
    return { id: file.id, name: file.name, kind: WorkspaceFiles.typeOf(file)?.kind ?? "document", mediaType: file.mediaType, sizeBytes: file.sizeBytes };
  }
}
