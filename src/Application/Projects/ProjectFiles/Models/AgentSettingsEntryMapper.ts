import type { ProjectAgentConfiguration } from "@/Domain/Project/Interfaces/ProjectAgentConfiguration";
import type { ProjectLibrarySwitches } from "@/Domain/Project/Interfaces/ProjectLibrarySwitches";

export class AgentSettingsEntryMapper
{
  static toEntry(configuration: ProjectAgentConfiguration): string | null
  {
    const { skills, mcpServers } = configuration.librarySwitches;

    const switches = {
      ...(configuration.instructions.enabled ? {} : { instructionsEnabled: false }),
      ...(configuration.skillsEnabled ? {} : { skillsEnabled: false }),
      ...(Object.keys(skills).length === 0 ? {} : { librarySkills: AgentSettingsEntryMapper.sorted(skills) }),
      ...(Object.keys(mcpServers).length === 0 ? {} : { libraryMcpServers: AgentSettingsEntryMapper.sorted(mcpServers) }),
    };

    return Object.keys(switches).length === 0 ? null : JSON.stringify(switches);
  }

  static instructionsEnabled(settings: string | null): boolean
  {
    return AgentSettingsEntryMapper.object(settings)["instructionsEnabled"] !== false;
  }

  // Enabled unless explicitly off: projects saved before new projects started with it off have no entry.
  static skillsEnabled(settings: string | null): boolean
  {
    return AgentSettingsEntryMapper.object(settings)["skillsEnabled"] !== false;
  }

  static librarySwitches(settings: string | null): ProjectLibrarySwitches
  {
    const value = AgentSettingsEntryMapper.object(settings);

    return {
      skills: AgentSettingsEntryMapper.flags(value["librarySkills"]),
      mcpServers: AgentSettingsEntryMapper.flags(value["libraryMcpServers"]),
    };
  }

  private static object(settings: string | null): Readonly<Record<string, unknown>>
  {
    if (settings === null) {
      return {};
    }

    try {
      const value: unknown = JSON.parse(settings);

      return typeof value === "object" && value !== null ? value as Readonly<Record<string, unknown>> : {};
    } catch {
      return {};
    }
  }

  private static flags(value: unknown): Readonly<Record<string, boolean>>
  {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return {};
    }

    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"));
  }

  private static sorted(flags: Readonly<Record<string, boolean>>): Readonly<Record<string, boolean>>
  {
    return Object.fromEntries(Object.entries(flags).sort(([left], [right]) => left.localeCompare(right, "en")));
  }
}
