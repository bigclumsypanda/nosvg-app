import { OPTIONAL_FRAME_ID, OPTIONAL_RENDER_DIMENSION } from "@/Application/Agents/Config/ToolSchemaFragments";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import type { NoSvgToolHandlerContext } from "@/Application/Agents/Interfaces/NoSvgToolHandlerContext";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";

import { MCP_EXPORT_LIMITS, MCP_EXPORT_TO_PROJECT_TOOL_NAME, MCP_EXPORT_TOOL_NAME } from "../Config/McpServerConfig";
import type { McpExportRequest } from "../Interfaces/McpExportRequest";
import type { McpExportToolDependencies } from "../Interfaces/McpExportToolDependencies";
import { MCP_EXPORT_FORMATS, type McpExportFormat } from "../Types/McpExportFormat";
import { McpFrameExporter } from "./McpFrameExporter";

export class McpExportFrameTool
{
  static bind(dependencies: McpExportToolDependencies): NoSvgBoundTool
  {
    const exporter = new McpFrameExporter(dependencies.renderer);

    const definition = AgentToolValidation.defineReadTool({
      name: MCP_EXPORT_TOOL_NAME,
      description:
        `Export the finished asset of a frame, or of one layer: format "svg" returns clean standalone SVG text, "png" returns the image (frame size by default, at most ${MCP_EXPORT_LIMITS.raster.maxDimension}px on the long side).`,
      inputSchema: McpExportFrameTool.schema(),
      validateFields: (input) => McpExportFrameTool.validate(input),
    });

    return {
      ...definition,
      verbatimResult: true,
      handle: async (input, context) => {
        const request = McpExportFrameTool.request(dependencies, input, context);

        return "error" in request ? { ok: false as const, error: request.error } : exporter.export(request);
      },
    };
  }

  static bindToProject(dependencies: McpExportToolDependencies): NoSvgBoundTool
  {
    const exporter = new McpFrameExporter(dependencies.renderer);

    const definition = AgentToolValidation.defineTool({
      name: MCP_EXPORT_TO_PROJECT_TOOL_NAME,
      description: "Export a frame, or one layer, as SVG or PNG into the project's files instead of returning it; the result gives the file id and a link to read it.",
      inputSchema: McpExportFrameTool.schema(),
      validateFields: (input) => McpExportFrameTool.validate(input),
    });

    return {
      ...definition,
      handle: async (input, context) => {
        const store = dependencies.store?.() ?? null;

        if (store === null) {
          return { ok: false as const, error: `${MCP_EXPORT_TO_PROJECT_TOOL_NAME}: open a project in NoSVG first` };
        }

        const request = McpExportFrameTool.request(dependencies, input, context);

        return "error" in request ? { ok: false as const, error: request.error } : exporter.exportToProject(request, store);
      },
    };
  }

  private static schema(): Record<string, unknown>
  {
    return AgentToolValidation.objectSchema({
      frameId: OPTIONAL_FRAME_ID,
      layerId: { type: "string", description: "Export only this layer; omit for the whole frame." },
      format: { type: "string", enum: [...MCP_EXPORT_FORMATS] },
      width: OPTIONAL_RENDER_DIMENSION,
      height: OPTIONAL_RENDER_DIMENSION,
    }, ["format"]);
  }

  private static request(dependencies: McpExportToolDependencies, input: Readonly<Record<string, unknown>>, context: NoSvgToolHandlerContext): McpExportRequest | { readonly error: string }
  {
    const frameId = input["frameId"];
    const resolved = dependencies.resolveTarget(typeof frameId === "string" ? frameId : undefined);

    if (!resolved.ok) {
      return { error: resolved.error };
    }

    const { layerId, width, height } = input;

    return {
      target: resolved.target,
      layerId: typeof layerId === "string" ? layerId : null,
      format: input["format"] as McpExportFormat,
      ...(typeof width === "number" ? { width } : {}),
      ...(typeof height === "number" ? { height } : {}),
      ...(context.signal === undefined ? {} : { signal: context.signal }),
      isCurrent: context.isCurrent,
    };
  }

  private static validate(input: Record<string, unknown>): string | null
  {
    const format = input["format"];

    if (typeof format !== "string" || !(MCP_EXPORT_FORMATS as readonly string[]).includes(format)) {
      return `format must be one of ${MCP_EXPORT_FORMATS.join(", ")}`;
    }

    const layerError = AgentToolValidation.optionalNonEmptyString(input, "layerId");

    if (layerError !== null) {
      return layerError;
    }

    for (const key of ["width", "height"]) {
      const value = input[key];
      const isPositiveInteger = typeof value === "number" && Number.isInteger(value) && value > 0;

      if (value !== undefined && !isPositiveInteger) {
        return `${key} must be a positive integer`;
      }
    }

    return AgentToolValidation.optionalNonEmptyString(input, "frameId");
  }
}
