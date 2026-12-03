import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";

import { MCP_CREATE_PROJECT_TOOL_NAME, MCP_OPEN_PROJECT_TOOL_NAME, MCP_SAVE_PROJECT_TOOL_NAME } from "../Config/McpServerConfig";
import type { McpProjectLifecycle } from "../Interfaces/McpProjectLifecycle";

export class McpProjectLifecycleTools
{
  static bind(lifecycle: McpProjectLifecycle): readonly NoSvgBoundTool[]
  {
    return [McpProjectLifecycleTools.open(lifecycle), McpProjectLifecycleTools.create(lifecycle), McpProjectLifecycleTools.save(lifecycle)];
  }

  private static open(lifecycle: McpProjectLifecycle): NoSvgBoundTool
  {
    const definition = AgentToolValidation.defineTool({
      name: MCP_OPEN_PROJECT_TOOL_NAME,
      description: "Open a NoSVG project file (.nosvg) by its absolute path; it replaces the open project. Refused while the open project has unsaved changes.",
      inputSchema: AgentToolValidation.objectSchema({ path: { type: "string", description: "Absolute path of the .nosvg file." } }, ["path"]),
      validateFields: (input) => AgentToolValidation.nonEmptyString(input["path"]) ? null : "path must be a non-empty string",
    });

    return {
      ...definition,
      handle: async (input) => {
        const unsaved = McpProjectLifecycleTools.unsavedWork(lifecycle);

        if (unsaved !== null) {
          return unsaved;
        }

        return McpProjectLifecycleTools.run(async () => {
          const admitted = await lifecycle.admit(String(input["path"]), "open");

          await lifecycle.open(admitted.path);

          return { ok: true, summary: `Opened ${lifecycle.current()?.name ?? admitted.path}; call get_project_context for its frames.`, data: { path: admitted.path } };
        });
      },
    };
  }

  private static create(lifecycle: McpProjectLifecycle): NoSvgBoundTool
  {
    const definition = AgentToolValidation.defineTool({
      name: MCP_CREATE_PROJECT_TOOL_NAME,
      description:
        "Create a new project with one Pack and frame; it replaces the open project and is kept in the user's project library (Documents/NoSVG) at once, autosaving from then on. Refused while the open project has unsaved changes.",
      inputSchema: AgentToolValidation.objectSchema({ name: { type: "string", description: "Project name." } }, ["name"]),
      validateFields: (input) => AgentToolValidation.nonEmptyString(input["name"]) ? null : "name must be a non-empty string",
    });

    return {
      ...definition,
      handle: async (input) => {
        const unsaved = McpProjectLifecycleTools.unsavedWork(lifecycle);

        if (unsaved !== null) {
          return unsaved;
        }

        return McpProjectLifecycleTools.run(async () => {
          await lifecycle.create(String(input["name"]).trim());

          return { ok: true, summary: `Created project ${lifecycle.current()?.name ?? String(input["name"])}; call get_project_context for its frame.` };
        });
      },
    };
  }

  private static save(lifecycle: McpProjectLifecycle): NoSvgBoundTool
  {
    const definition = AgentToolValidation.defineTool({
      name: MCP_SAVE_PROJECT_TOOL_NAME,
      description:
        "Save the open project, only when the user asks. Without path: into its own file now (projects also autosave). With path: as that absolute .nosvg file, which it lives in from then on; an existing file is replaced only with overwrite: true.",
      inputSchema: AgentToolValidation.objectSchema({
        path: { type: "string", description: "Absolute path of the .nosvg file to save as." },
        overwrite: { type: "boolean", description: "Replace a file already there (only when the user asked)." },
      }),
      validateFields: (input) => {
        if (input["path"] !== undefined && !AgentToolValidation.nonEmptyString(input["path"])) {
          return "path must be a non-empty string";
        }

        return input["overwrite"] === undefined || typeof input["overwrite"] === "boolean" ? null : "overwrite must be a boolean";
      },
    });

    return {
      ...definition,
      handle: async (input) => {
        const project = lifecycle.current();

        if (project === null) {
          return { ok: false, error: "No project is open in NoSVG." };
        }

        const named = typeof input["path"] === "string" ? input["path"] : null;

        if (named === null && project.path === null) {
          return { ok: false, error: "This project has no file yet: pass path (an absolute .nosvg path the user chose)." };
        }

        if (named === null) {
          return McpProjectLifecycleTools.run(async () => ({ ok: true, summary: `Saved ${project.name}.`, data: { path: await lifecycle.save() } }));
        }

        return McpProjectLifecycleTools.run(async () => {
          const admitted = await lifecycle.admit(named, "save");

          if (admitted.exists && admitted.path !== project.path && input["overwrite"] !== true) {
            return { ok: false, error: `${admitted.path} already exists; pass overwrite: true only when the user asked to replace it.` };
          }

          return { ok: true, summary: `Saved ${project.name} as ${admitted.path}.`, data: { path: await lifecycle.saveAs(admitted.path) } };
        });
      },
    };
  }

  private static unsavedWork(lifecycle: McpProjectLifecycle): NoSvgToolOutcome | null
  {
    const project = lifecycle.current();

    if (project === null || !project.unsaved) {
      return null;
    }

    if (project.path === null) {
      return {
        ok: false,
        error: `${project.name} has no file: NoSVG could not keep it in the project library. Ask the user whether to keep it (save_project with a path) before opening another project.`,
      };
    }

    if (project.status === "save-error" || project.status === "external-conflict") {
      return { ok: false, error: `${project.name} has changes NoSVG could not save; ask the user to resolve it in NoSVG first.` };
    }

    return { ok: false, error: `${project.name} has changes NoSVG is still saving; call again in a moment.` };
  }

  private static async run(action: () => Promise<NoSvgToolOutcome>): Promise<NoSvgToolOutcome>
  {
    try {
      return await action();
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
}
