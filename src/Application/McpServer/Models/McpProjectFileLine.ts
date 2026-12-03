import { MCP_RECENT_PROJECTS_LISTED, MCP_SERVER_NO_PROJECT_MESSAGE } from "../Config/McpServerConfig";
import type { McpProjectLifecycle } from "../Interfaces/McpProjectLifecycle";

export class McpProjectFileLine
{
  static describe(lifecycle: McpProjectLifecycle): string
  {
    const project = lifecycle.current();

    if (project === null) {
      return MCP_SERVER_NO_PROJECT_MESSAGE;
    }

    if (project.path === null) {
      return `Project file: none yet (NoSVG is placing it in the project library; if it cannot, save_project with a path keeps it when the user asks).`;
    }

    if (project.unsaved) {
      return `Project file: ${project.path} (changes being saved).`;
    }

    return `Project file: ${project.path} (saved${project.savedAt === null ? "" : ` at ${McpProjectFileLine.clock(project.savedAt)}`}).`;
  }

  static start(lifecycle: McpProjectLifecycle): string
  {
    const recent = lifecycle.recent().slice(0, MCP_RECENT_PROJECTS_LISTED);
    const lines = recent.map((entry) => `- ${entry.name}: ${entry.path}`);

    return [MCP_SERVER_NO_PROJECT_MESSAGE, ...(lines.length === 0 ? [] : ["Recent projects:", ...lines])].join("\n");
  }

  private static clock(date: Date): string
  {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
}
