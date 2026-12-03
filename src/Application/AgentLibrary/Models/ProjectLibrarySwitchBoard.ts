import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import type { ProjectLibrarySwitches } from "@/Domain/Project/Interfaces/ProjectLibrarySwitches";

export class ProjectLibrarySwitchBoard
{
  private readonly accessor: ProjectFileAccessor;

  constructor(accessor: ProjectFileAccessor)
  {
    this.accessor = accessor;
  }

  assertProject(projectId: string): void
  {
    if (this.accessor.get().id !== projectId) {
      throw new Error("project identity does not match the open project file");
    }
  }

  skillEnabled(id: string, libraryDefault: boolean): boolean
  {
    return this.switches().skills[id] ?? libraryDefault;
  }

  mcpServerEnabled(id: string, libraryDefault: boolean): boolean
  {
    return this.switches().mcpServers[id] ?? libraryDefault;
  }

  setSkill(id: string, enabled: boolean, libraryDefault: boolean, name: string): void
  {
    const skills = ProjectLibrarySwitchBoard.next(this.switches().skills, id, enabled, libraryDefault);

    if (skills !== null) {
      this.write({ ...this.switches(), skills }, `${enabled ? "Enable" : "Disable"} skill ${name}`, "agent:skills");
    }
  }

  setMcpServer(id: string, enabled: boolean, libraryDefault: boolean, stableKey: string): void
  {
    const mcpServers = ProjectLibrarySwitchBoard.next(this.switches().mcpServers, id, enabled, libraryDefault);

    if (mcpServers !== null) {
      this.write({ ...this.switches(), mcpServers }, `${enabled ? "Enable" : "Disable"} MCP server ${stableKey}`, "agent:mcp");
    }
  }

  get skillsEnabled(): boolean
  {
    return this.accessor.get().agentConfiguration.skillsEnabled;
  }

  setSkillsEnabled(enabled: boolean, at: string): void
  {
    const project = this.accessor.get();

    if (project.agentConfiguration.skillsEnabled === enabled) {
      return;
    }

    this.accessor.update({ ...project, agentConfiguration: { ...project.agentConfiguration, skillsEnabled: enabled }, updatedAt: at }, enabled ? "Enable skills" : "Disable skills", "agent:skills");
  }

  private switches(): ProjectLibrarySwitches
  {
    return this.accessor.get().agentConfiguration.librarySwitches;
  }

  private write(librarySwitches: ProjectLibrarySwitches, summary: string, scope: string): void
  {
    const project = this.accessor.get();

    this.accessor.update({ ...project, agentConfiguration: { ...project.agentConfiguration, librarySwitches }, updatedAt: new Date().toISOString() }, summary, scope);
  }

  private static next(current: Readonly<Record<string, boolean>>, id: string, enabled: boolean, libraryDefault: boolean): Readonly<Record<string, boolean>> | null
  {
    if (enabled === libraryDefault) {
      if (!(id in current)) {
        return null;
      }

      return Object.fromEntries(Object.entries(current).filter(([key]) => key !== id));
    }

    return current[id] === enabled ? null : { ...current, [id]: enabled };
  }
}
