import type { ProjectAgentConfiguration } from "@/Domain/Project/Interfaces/ProjectAgentConfiguration";
import type { ProjectMcpServerSnapshot } from "@/Domain/Project/Interfaces/ProjectMcpServerSnapshot";
import type { ProjectSkillSnapshot } from "@/Domain/Project/Interfaces/ProjectSkillSnapshot";

import type { AgentEntries } from "../Interfaces/AgentEntries";
import { AgentSettingsEntryMapper } from "./AgentSettingsEntryMapper";
import { ReferenceEntriesMapper } from "./ReferenceEntriesMapper";

export class AgentEntriesMapper
{
  static toEntries(configuration: ProjectAgentConfiguration): AgentEntries
  {
    const instructions = configuration.instructions.markdown.length > 0 ? configuration.instructions.markdown : null;

    const skills = [...configuration.skills].sort((a, b) => {
      if (a.position !== b.position) {
        return a.position - b.position;
      }

      if (a.name < b.name) {
        return -1;
      }

      if (a.name > b.name) {
        return 1;
      }

      return 0;
    });

    let skillsIndex: string | null;

    if (skills.length > 0) {
      skillsIndex = JSON.stringify(skills.map((skill) => ({
        description: skill.description,
        enabled: skill.enabled,
        id: skill.id,
        name: skill.name,
        position: skill.position,
      })));
    } else {
      skillsIndex = null;
    }

    const skillBodies: Record<string, string> = {};
    const skillResources: Record<string, Record<string, string>> = {};

    for (const skill of skills) {
      skillBodies[skill.id] = skill.bodyMarkdown;

      if (skill.resources.length > 0) {
        const resources: Record<string, string> = {};

        for (const resource of skill.resources) {
          resources[resource.relativePath] = resource.content;
        }

        skillResources[skill.id] = resources;
      }
    }

    let mcp: string | null;

    if (configuration.mcpServers.length > 0) {
      mcp = JSON.stringify(
        [...configuration.mcpServers]
          .sort((a, b) => {
            if (a.stableKey < b.stableKey) {
              return -1;
            }

            if (a.stableKey > b.stableKey) {
              return 1;
            }

            return 0;
          })
          .map((server) => AgentEntriesMapper.toMcpJson(server)),
      );
    } else {
      mcp = null;
    }

    return {
      instructions,
      skillsIndex,
      skillBodies,
      skillResources,
      mcp,
      settings: AgentSettingsEntryMapper.toEntry(configuration),
      ...ReferenceEntriesMapper.toEntries(configuration.references),
    };
  }

  static fromEntries(entries: AgentEntries, now: string): ProjectAgentConfiguration
  {
    const skills = AgentEntriesMapper.parseSkills(entries, now);
    const mcpServers = AgentEntriesMapper.parseMcp(entries, now);

    return {
      instructions: { markdown: entries.instructions ?? "", enabled: AgentSettingsEntryMapper.instructionsEnabled(entries.settings), updatedAt: null },
      skills,
      skillsEnabled: AgentSettingsEntryMapper.skillsEnabled(entries.settings),
      mcpServers,
      librarySwitches: AgentSettingsEntryMapper.librarySwitches(entries.settings),
      references: ReferenceEntriesMapper.fromEntries(entries, now),
    };
  }

  private static toMcpJson(server: ProjectMcpServerSnapshot): Record<string, unknown>
  {
    return {
      allowedTools: server.allowedTools,
      authMode: server.authMode,
      createdAt: server.createdAt,
      deniedTools: [...server.deniedTools],
      displayName: server.displayName,
      enabled: server.enabled,
      id: server.id,
      secretRef: server.secretRef,
      stableKey: server.stableKey,
      timeoutMs: server.timeoutMs,
      transportPolicy: server.transportPolicy,
      updatedAt: server.updatedAt,
      url: server.url,
    };
  }

  private static parseSkills(entries: AgentEntries, now: string): ProjectSkillSnapshot[]
  {
    if (entries.skillsIndex === null) {
      return [];
    }

    const index = JSON.parse(entries.skillsIndex) as readonly {
      readonly id: string;
      readonly name: string;
      readonly description: string;
      readonly enabled: boolean;
      readonly position: number;
    }[];

    return index.map((item) => ({
      bodyMarkdown: entries.skillBodies[item.id] ?? "",
      createdAt: now,
      description: item.description,
      enabled: item.enabled,
      id: item.id,
      name: item.name,
      position: item.position,
      resources: Object.entries(entries.skillResources[item.id] ?? {}).map(([relativePath, content]) => ({
        content,
        contentType: "text/markdown",
        createdAt: now,
        relativePath,
      })),
      updatedAt: now,
    }));
  }

  private static parseMcp(entries: AgentEntries, now: string): ProjectMcpServerSnapshot[]
  {
    if (entries.mcp === null) {
      return [];
    }

    const list = JSON.parse(entries.mcp) as readonly {
      readonly id: string;
      readonly stableKey: string;
      readonly displayName: string;
      readonly url: string;
      readonly enabled: boolean;
      readonly transportPolicy: ProjectMcpServerSnapshot["transportPolicy"];
      readonly authMode: ProjectMcpServerSnapshot["authMode"];
      readonly secretRef: string | null;
      readonly timeoutMs: number;
      readonly allowedTools: readonly string[] | null;
      readonly deniedTools: readonly string[];
      readonly createdAt: string;
      readonly updatedAt: string;
    }[];

    return list.map((server) => ({
      allowedTools: server.allowedTools,
      authMode: server.authMode,
      createdAt: server.createdAt ?? now,
      deniedTools: server.deniedTools,
      displayName: server.displayName,
      enabled: server.enabled,
      id: server.id,
      secretRef: server.secretRef,
      stableKey: server.stableKey,
      timeoutMs: server.timeoutMs,
      transportPolicy: server.transportPolicy,
      updatedAt: server.updatedAt ?? now,
      url: server.url,
    }));
  }
}
