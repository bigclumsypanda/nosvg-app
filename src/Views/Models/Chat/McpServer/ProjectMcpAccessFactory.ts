import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import type { McpImage } from "@/Application/Mcp/Interfaces/McpImage";
import type { McpProjectAccess } from "@/Application/Mcp/Interfaces/McpProjectAccess";
import { McpResultFileLibrary } from "@/Application/Mcp/Models/McpResultFileLibrary";
import { ProjectMcpImageSource } from "@/Application/Mcp/Models/ProjectMcpImageSource";
import { McpFrameExporter } from "@/Application/McpServer/Models/McpFrameExporter";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";
import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";

import { MCP_PROJECT_SERVER_CONTEXT_KEY } from "./Config/McpServerToolSetConfig";
import { McpServerToolSetProvider } from "./McpServerToolSetProvider";

export class ProjectMcpAccessFactory
{
  static create(input: {
    readonly projectId: string;
    readonly service: WorkspaceFileService | null;
    readonly files: ProjectFileToolDependencies | null;
    readonly transcoder: PictureTranscoder;
    readonly renderer: RendererAccessPort;
    readonly context: () => ScopedAgentRunContext | null;
  }): McpProjectAccess | null
  {
    const { projectId, service, files } = input;

    if (service === null || files === null || service.currentProjectId() !== projectId) {
      return null;
    }

    const exporter = new McpFrameExporter(input.renderer);

    return {
      files: new McpResultFileLibrary(service, projectId, input.transcoder),
      pictures: input.transcoder,
      images: new ProjectMcpImageSource({
        files: files.files,
        readBytes: files.readBytes,
        placeable: files.placeable,
        renderSvg: (svg, width, height) => ProjectMcpAccessFactory.renderSvg(input.renderer, svg, { width, height }),
        render: (frameId, layerId) => ProjectMcpAccessFactory.render({ exporter, context: input.context, projectId }, frameId, layerId),
      }),
    };
  }

  private static async renderSvg(renderer: RendererAccessPort, svg: string, size: { readonly width: number; readonly height: number }): Promise<Uint8Array>
  {
    const rendered = await renderer.renderPng({
      svg,
      sanitized: true,
      revision: 0,
      width: size.width,
      height: size.height,
      background: { kind: "transparent" },
      fonts: await RenderFontSettings.forMarkup(svg),
      purpose: "export",
    });

    return rendered.bytes;
  }

  private static async render(
    using: { readonly exporter: McpFrameExporter; readonly context: () => ScopedAgentRunContext | null; readonly projectId: string },
    frameId: string,
    layerId: string | null,
  ): Promise<McpImage>
  {
    const live = using.context();

    if (live === null || live.projectId !== using.projectId) {
      throw new Error("the project of this call is no longer open in NoSVG");
    }

    const scope = AgentRunScopeModel.capture({ projectId: live.projectId, packId: live.packId, chatId: MCP_PROJECT_SERVER_CONTEXT_KEY, projectRevision: live.projectRevision });
    const target = McpServerToolSetProvider.exportTarget(live, scope, frameId);

    if (!target.ok) {
      throw new Error(target.error);
    }

    const picture = await using.exporter.picture({ target: target.target, layerId });

    if (!picture.ok) {
      throw new Error(picture.error);
    }

    return { bytes: picture.bytes, mediaType: "image/png" };
  }
}
