import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";
import { ProjectFileReadHandlers } from "@/Application/Agents/Tools/ProjectFileReadHandlers";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";
import { WORKSPACE_FILE_LIMITS, WORKSPACE_FILE_TYPES } from "@/Domain/Project/Config/WorkspaceFileConfig";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { MCP_ADD_PROJECT_FILE_TOOL_NAME } from "../Config/McpServerConfig";
import type { McpProjectFileStore } from "../Interfaces/McpProjectFileStore";
import { McpDataUri } from "./McpDataUri";

export class McpAddProjectFileTool
{
  static bind(store: () => McpProjectFileStore | null): NoSvgBoundTool
  {
    const accept = WORKSPACE_FILE_TYPES.map((type) => type.mediaType);

    const definition = AgentToolValidation.defineTool({
      name: MCP_ADD_PROJECT_FILE_TOOL_NAME,
      description: `Add a picture (PNG, JPEG, WebP, GIF, SVG) or document (PDF, TXT, Markdown, CSV, JSON) to the project's files, up to ${
        WORKSPACE_FILE_LIMITS.maxFileBytes / (1024 * 1024)
      } MB. Pass the bytes as a data: URI; the result gives the file id to use with read_project_file and place_project_file. Adding the same bytes again returns the file already there.`,
      inputSchema: AgentToolValidation.objectSchema({
        name: { type: "string", description: "File name with its extension, e.g. mood.png." },
        data: {
          type: "string",
          description: "The file as data:<type>;base64,<bytes>. Links and file paths are refused.",
          "x-mcp-file": { accept, maxSize: WORKSPACE_FILE_LIMITS.maxFileBytes },
        },
      }, ["data"]),
      validateFields: (input) => typeof input["data"] === "string" ? AgentToolValidation.optionalNonEmptyString(input, "name") : "data must be a data: URI string",
    });

    return {
      ...definition,
      handle: async (input) => {
        const target = store();

        if (target === null) {
          return { ok: false, error: "Open a project in NoSVG first: files belong to a project." };
        }

        return McpAddProjectFileTool.add(target, input);
      },
    };
  }

  private static async add(store: McpProjectFileStore, input: Readonly<Record<string, unknown>>): Promise<NoSvgToolOutcome>
  {
    const decoded = McpDataUri.decode(String(input["data"]), WORKSPACE_FILE_LIMITS.maxFileBytes);

    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }

    const requested = typeof input["name"] === "string" ? input["name"] : decoded.name;

    try {
      const file = await store.add(McpAddProjectFileTool.name(requested, decoded.mediaType), decoded.bytes);

      return { ok: true, summary: `Project file ${file.id}: ${file.name}`, data: { file: ProjectFileReadHandlers.describe(file) } };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private static name(requested: string | null, mediaType: string | null): string
  {
    const extension = mediaType === null ? undefined : WorkspaceFiles.typeOf({ mediaType })?.extension;
    const base = requested?.trim() || "file";

    if (WorkspaceFiles.typeOfName(base) !== undefined || extension === undefined) {
      return base;
    }

    return `${base}.${extension}`;
  }
}
