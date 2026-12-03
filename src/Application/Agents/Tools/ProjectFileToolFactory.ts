import { PROJECT_FILE_TOOL_CONFIG } from "../Config/ProjectFileToolConfig";
import type { ImageSourcePlacerDependencies } from "../Interfaces/ImageSourcePlacerDependencies";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { NoSvgToolHandlerContext } from "../Interfaces/NoSvgToolHandlerContext";
import type { ProjectFileToolDependencies } from "../Interfaces/ProjectFileToolDependencies";
import type { ImageSourceResolution } from "../Types/ImageSourceResolution";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import { ImageSourcePlacer } from "./ImageSourcePlacer";
import { ProjectFileReadHandlers } from "./ProjectFileReadHandlers";
import { ProjectFileToolDefinitions } from "./ProjectFileToolDefinitions";

export class ProjectFileToolFactory
{
  static create(dependencies: ProjectFileToolDependencies, frames: Pick<ImageSourcePlacerDependencies, "frame" | "noteFrameCommit">): readonly NoSvgBoundTool[]
  {
    const handlers: Readonly<Record<string, NoSvgToolHandler>> = {
      list_project_files: (input) => Promise.resolve(ProjectFileReadHandlers.list(dependencies, input)),
      read_project_file: (input) => ProjectFileReadHandlers.read(dependencies, input),
      place_project_file: ImageSourcePlacer.create({
        ...frames,
        toolName: PROJECT_FILE_TOOL_CONFIG.placeToolName,
        commitSummary: PROJECT_FILE_TOOL_CONFIG.commitSummary,
        ingest: dependencies.ingest,
        resolve: (input) => ProjectFileToolFactory.resolve(dependencies, String(input["file"])),
      }),
      save_image_from_url: (input, context) => ProjectFileToolFactory.saveFromUrl(dependencies, input, context),
    };

    return ProjectFileToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: handlers[definition.name] ?? (() => Promise.resolve({ ok: false as const, error: `no handler for '${definition.name}'` })),
    }));
  }

  private static async saveFromUrl(dependencies: ProjectFileToolDependencies, input: Readonly<Record<string, unknown>>, context: NoSvgToolHandlerContext): Promise<NoSvgToolOutcome>
  {
    const url = String(input["url"]).trim();
    const name = typeof input["name"] === "string" ? input["name"] : null;

    try {
      const file = await dependencies.saveImageFromUrl(url, name, { ...(context.signal === undefined ? {} : { signal: context.signal }), isCurrent: context.isCurrent });

      return { ok: true, summary: `Saved ${file.name} as project file ${file.id}`, data: { file: ProjectFileReadHandlers.describe(file) } };
    } catch (error) {
      return { ok: false, error: `save_image_from_url: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  private static async resolve(dependencies: ProjectFileToolDependencies, reference: string): Promise<ImageSourceResolution>
  {
    const file = ProjectFileReadHandlers.find(dependencies, reference);

    if ("error" in file) {
      return { ok: false, error: file.error };
    }

    const kind = ProjectFileToolFactory.kindOf(file.mediaType);

    if (kind === "document") {
      return { ok: false, error: `${file.name} is a document; only pictures and SVG files can be placed` };
    }

    if (PROJECT_FILE_TOOL_CONFIG.unplaceableMediaTypes.includes(file.mediaType)) {
      return { ok: false, error: `${file.name} is a GIF, which would freeze on its first frame; ask the user for a PNG, JPEG, WebP or SVG` };
    }

    let bytes: Uint8Array;

    try {
      bytes = await dependencies.readBytes(file);
    } catch {
      return { ok: false, error: `${file.name} is not on this computer; ask the user to add the file again` };
    }

    try {
      return { ok: true, sourceKey: `file:${file.sha256}`, name: file.name, source: await dependencies.placeable.preparePlaceable(file, bytes) };
    } catch (error) {
      return { ok: false, error: `${file.name} cannot be placed: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  private static kindOf(mediaType: string): "picture" | "document"
  {
    return mediaType.startsWith("image/") ? "picture" : "document";
  }
}
