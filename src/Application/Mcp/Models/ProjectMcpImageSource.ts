import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { MCP_SVG_PICTURE_SIZE } from "../Config/McpImageConfig";
import type { McpImage } from "../Interfaces/McpImage";
import type { McpImageSource } from "../Interfaces/McpImageSource";
import type { ProjectMcpImageSourceDependencies } from "../Interfaces/ProjectMcpImageSourceDependencies";
import type { McpImageOrigin } from "../Types/McpImageOrigin";

export class ProjectMcpImageSource implements McpImageSource
{
  private readonly dependencies: ProjectMcpImageSourceDependencies;

  constructor(dependencies: ProjectMcpImageSourceDependencies)
  {
    this.dependencies = dependencies;
  }

  image(origin: McpImageOrigin): Promise<McpImage>
  {
    return origin.kind === "file" ? this.file(origin.fileId) : this.dependencies.render(origin.frameId, origin.layerId);
  }

  private async file(reference: string): Promise<McpImage>
  {
    const file = this.dependencies.files().find((candidate) => candidate.id === reference || candidate.name === reference);

    if (file === undefined) {
      throw new Error(`no project file '${reference}'; list_project_files gives the ids`);
    }

    const isVector = WorkspaceFiles.isVector(file);

    if (!isVector && !WorkspaceFiles.isImage(file)) {
      throw new Error(`${file.name} is a document, not a picture`);
    }

    let bytes: Uint8Array;

    try {
      bytes = await this.dependencies.readBytes(file);
    } catch {
      throw new Error(`${file.name} is not on this computer; ask the user to add the file again`);
    }

    return isVector ? this.rasterized(file, bytes) : { bytes, mediaType: file.mediaType };
  }

  private async rasterized(file: WorkspaceFile, bytes: Uint8Array): Promise<McpImage>
  {
    const prepared = await this.dependencies.placeable.preparePlaceable(file, bytes).catch(() => {
      throw new Error(`${file.name} could not be read as SVG`);
    });

    const { minLongestSide, maxLongestSide } = MCP_SVG_PICTURE_SIZE;
    const longest = Math.max(prepared.width, prepared.height, 1);
    const scale = Math.min(Math.max(longest, minLongestSide), maxLongestSide) / longest;
    const width = Math.max(1, Math.round(prepared.width * scale));
    const height = Math.max(1, Math.round(prepared.height * scale));

    return { bytes: await this.dependencies.renderSvg(prepared.data, width, height), mediaType: "image/png" };
  }
}
