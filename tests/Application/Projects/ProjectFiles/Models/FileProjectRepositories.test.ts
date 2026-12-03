import { describe, expect, it } from "vitest";

import { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { LibraryMcpServerRepository } from "@/Application/AgentLibrary/Models/LibraryMcpServerRepository";
import { ProjectLibrarySwitchBoard } from "@/Application/AgentLibrary/Models/ProjectLibrarySwitchBoard";
import { ProjectInstructionsStore } from "@/Application/Projects/AgentResources/ProjectInstructionsStore";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { FileProjectInstructionsRepository } from "@/Application/Projects/ProjectFiles/Models/FileProjectInstructionsRepository";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

import { InMemoryAgentLibraryRepository } from "@test/Fakes/InMemoryAgentLibraryRepository";

function createAccessor(): ProjectFileAccessor & { current(): ReturnType<ProjectFileAccessor["get"]> }
{
  let project = ProjectFileFactory.create({});

  return {
    current: () => project,
    get: () => project,
    update: (next) => {
      project = next;
    },
  };
}

describe("agent repositories", () => {
  it("persists instructions through the open file with validation", async () => {
    const accessor = createAccessor();
    const store = new ProjectInstructionsStore(new FileProjectInstructionsRepository(accessor), () => "2026-09-16T00:00:00.000Z");
    const projectId = accessor.get().id as string;
    const saved = await store.save({ enabled: true, markdown: "# Guide", projectId });

    expect(saved.markdown).toEqual("# Guide");
    expect((await store.load(projectId)).markdown).toEqual("# Guide");
  });

  it("keeps a shared server's default in the library and a project's differing choice in the project only", async () => {
    const accessor = createAccessor();
    const library = new AgentLibraryStore(new InMemoryAgentLibraryRepository());
    const projectId = accessor.get().id as string;
    const shared = new LibraryMcpServerRepository(library, null);
    const inProject = new LibraryMcpServerRepository(library, new ProjectLibrarySwitchBoard(accessor));
    const at = "2026-09-16T00:00:00.000Z";

    await shared.save({
      id: "server-1",
      projectId: "library",
      stableKey: "tracker",
      displayName: "Tracker",
      url: "https://mcp.example.com",
      enabled: true,
      transportPolicy: "streamable-http",
      authMode: "bearer",
      secretRef: "tracker-token",
      timeoutMs: 5_000,
      allowedTools: null,
      deniedTools: [],
      createdAt: at,
      updatedAt: at,
    });

    const server = (await inProject.list(projectId))[0]!;
    await inProject.save({ ...server, enabled: false });

    expect(library.mcpServer("server-1")).toMatchObject({ enabled: true, secretRef: "tracker-token" });
    expect(accessor.current().agentConfiguration.librarySwitches.mcpServers).toEqual({ "server-1": false });
    expect((await inProject.list(projectId))[0]?.enabled).toBe(false);

    await inProject.save({ ...server, enabled: true });

    expect(accessor.current().agentConfiguration.librarySwitches.mcpServers).toEqual({});
  });
});
