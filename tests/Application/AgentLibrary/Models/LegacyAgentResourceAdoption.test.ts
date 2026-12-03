import { describe, expect, it } from "vitest";

import { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { LegacyAgentResourceAdoption } from "@/Application/AgentLibrary/Models/LegacyAgentResourceAdoption";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

import { InMemoryAgentLibraryRepository } from "@test/Fakes/InMemoryAgentLibraryRepository";

const AT = "2026-09-16T00:00:00.000Z";

function legacyProject(): ProjectFile
{
  const project = ProjectFileFactory.create({ name: "Old" });

  return {
    ...project,
    agentConfiguration: {
      ...project.agentConfiguration,
      skills: [
        { id: "skill-on", name: "icons", description: "On here.", bodyMarkdown: "Body", enabled: true, position: 0, createdAt: AT, updatedAt: AT, resources: [] },
        { id: "skill-off", name: "palette", description: "Off here.", bodyMarkdown: "Body", enabled: false, position: 1, createdAt: AT, updatedAt: AT, resources: [] },
      ],
      mcpServers: [{
        id: "server-1",
        stableKey: "tracker",
        displayName: "Tracker",
        url: "https://mcp.example.com",
        enabled: true,
        transportPolicy: "streamable-http",
        authMode: "none",
        secretRef: null,
        timeoutMs: 5_000,
        allowedTools: null,
        deniedTools: [],
        createdAt: AT,
        updatedAt: AT,
      }],
    },
  };
}

describe("LegacyAgentResourceAdoption", () => {
  it("moves a saved project's own skills and servers into the library without changing what the project uses", async () => {
    const library = new AgentLibraryStore(new InMemoryAgentLibraryRepository());
    const adoption = new LegacyAgentResourceAdoption(library);

    const prepared = await adoption.prepare(legacyProject());

    expect(prepared.agentConfiguration.skills).toEqual([]);
    expect(prepared.agentConfiguration.mcpServers).toEqual([]);
    expect(library.skills.map((skill) => [skill.name, skill.enabled])).toEqual([["icons", false], ["palette", false]]);
    expect(prepared.agentConfiguration.librarySwitches).toEqual({ skills: { "skill-on": true }, mcpServers: { "server-1": true } });

    await adoption.prepare(legacyProject());

    expect(library.skills).toHaveLength(2);
    expect(library.mcpServers).toHaveLength(1);
  });
});
