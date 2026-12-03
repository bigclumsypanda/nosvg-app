import { describe, expect, it } from "vitest";

import { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { ProjectResourceToolFactory } from "@/Application/Agents/Tools/ProjectResourceToolFactory";
import { ProjectAgentResourcesServiceFactory } from "@/Application/Projects/AgentResources/ProjectAgentResourcesServiceFactory";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

import { InMemoryAgentLibraryRepository } from "@test/Fakes/InMemoryAgentLibraryRepository";

function fixture()
{
  const withSkills = (project: ProjectFile): ProjectFile => ({ ...project, agentConfiguration: { ...project.agentConfiguration, skillsEnabled: true } });
  let projectA: ProjectFile = withSkills(ProjectFileFactory.create({ name: "A" }));
  let projectB: ProjectFile = withSkills(ProjectFileFactory.create({ name: "B" }));

  const accessorFor = (id: "a" | "b"): ProjectFileAccessor => ({
    get: () => id === "a" ? projectA : projectB,
    update: (next) => {
      if (id === "a") {
        projectA = next;
      } else {
        projectB = next;
      }
    },
  });

  const options = { now: () => "2026-01-01T00:00:00.000Z" };
  const library = new AgentLibraryStore(new InMemoryAgentLibraryRepository());
  const serviceA = ProjectAgentResourcesServiceFactory.create(accessorFor("a"), library, options);
  const serviceB = ProjectAgentResourcesServiceFactory.create(accessorFor("b"), library, options);
  const projectIdA = projectA.id;
  const projectIdB = projectB.id;

  return {
    serviceA,
    serviceB,
    projectIdA,
    projectIdB,
    snapshotA: (): ProjectFile => projectA,
    snapshotB: (): ProjectFile => projectB,
  };
}

describe("ProjectAgentResourcesService", () => {
  it("persists project instructions and reports them in diagnostics", async () => {
    const { serviceA, projectIdA } = fixture();

    await expect(serviceA.loadInstructions(projectIdA)).resolves.toMatchObject({
      markdown: "",
      enabled: true,
      updatedAt: null,
    });

    const saved = await serviceA.saveInstructions({
      projectId: projectIdA,
      markdown: "Always use a grid.",
      enabled: false,
    });

    expect(saved).toMatchObject({ markdown: "Always use a grid.", enabled: false });

    await expect(serviceA.loadInstructions(projectIdA)).resolves.toMatchObject({
      markdown: "Always use a grid.",
      enabled: false,
    });

    const diagnostics = await serviceA.diagnostics(projectIdA);

    expect(diagnostics).toMatchObject({
      instructionsConfigured: true,
      instructionsEnabled: false,
      instructionsLength: 18,
      skillCount: 0,
      enabledSkillCount: 0,
    });
  });

  it("rejects over-long instructions", async () => {
    const { serviceA, projectIdA } = fixture();

    await expect(serviceA.saveInstructions({
      projectId: projectIdA,
      markdown: "x".repeat(20_001),
      enabled: true,
    })).rejects.toMatchObject({ name: "AgentResourceError" });
  });

  it("creates, edits, disables and deletes skills", async () => {
    const { serviceA, projectIdA } = fixture();

    await serviceA.saveSkill(projectIdA, {
      name: "icon-design",
      description: "Designs icons.",
      body: "Body A",
      enabled: true,
      resources: [{ path: "reference/colors.md", contentType: "text/markdown", content: "palette" }],
    });

    await expect(serviceA.loadSkill(projectIdA, "icon-design")).resolves.toMatchObject({
      name: "icon-design",
      description: "Designs icons.",
      body: "Body A",
      enabled: true,
      resources: [{ path: "reference/colors.md", contentType: "text/markdown", content: "palette" }],
    });

    await serviceA.saveSkill(projectIdA, {
      previousName: "icon-design",
      name: "icon-design",
      description: "Updated.",
      body: "Body B",
      enabled: false,
      resources: [],
    });

    expect(await serviceA.listSkills(projectIdA)).toEqual([
      { name: "icon-design", description: "Updated.", enabled: false, resourceCount: 0 },
    ]);

    await serviceA.deleteSkill(projectIdA, "icon-design");
    await expect(serviceA.listSkills(projectIdA)).resolves.toHaveLength(0);
  });

  it("validates names, descriptions and resource paths before persisting", async () => {
    const { serviceA, projectIdA } = fixture();

    await expect(serviceA.saveSkill(projectIdA, {
      name: "Bad Name",
      description: "d",
      body: "",
      enabled: true,
      resources: [],
    })).rejects.toMatchObject({ name: "AgentResourceError" });

    await expect(serviceA.saveSkill(projectIdA, {
      name: "valid-name",
      description: "d",
      body: "",
      enabled: true,
      resources: [{ path: "../escape.md", contentType: "text/markdown", content: "x" }],
    })).rejects.toMatchObject({ name: "AgentResourceError" });

    await expect(serviceA.listSkills(projectIdA)).resolves.toHaveLength(0);
  });

  it("duplicates a skill with its resources", async () => {
    const { serviceA, projectIdA } = fixture();

    await serviceA.saveSkill(projectIdA, {
      name: "icon-design",
      description: "Designs icons.",
      body: "Body",
      enabled: true,
      resources: [{ path: "reference/colors.md", contentType: "text/markdown", content: "palette" }],
    });

    const summaries = await serviceA.duplicateSkill(projectIdA, "icon-design");

    expect(summaries.map((summary) => summary.name)).toEqual(["icon-design", "icon-design-copy"]);

    await expect(serviceA.loadSkill(projectIdA, "icon-design-copy")).resolves.toMatchObject({
      body: "Body",
      resources: [{ path: "reference/colors.md", contentType: "text/markdown", content: "palette" }],
    });
  });

  it("shares skills across projects while each project keeps its own switch", async () => {
    const { serviceA, serviceB, projectIdA, projectIdB, snapshotA, snapshotB } = fixture();

    await serviceA.saveSkill(projectIdA, {
      name: "icon-design",
      description: "Shared.",
      body: "Body",
      enabled: true,
      resources: [],
    });

    await expect(serviceB.listSkills(projectIdB)).resolves.toMatchObject([{ name: "icon-design", enabled: true }]);

    await serviceB.setSkillEnabled(projectIdB, "icon-design", false);

    expect((await serviceB.runtimeResources(projectIdB)).skills).toEqual([]);
    expect((await serviceA.runtimeResources(projectIdA)).skills).toEqual([{ name: "icon-design", description: "Shared." }]);
    expect(Object.values(snapshotB().agentConfiguration.librarySwitches.skills)).toEqual([false]);
    expect(snapshotA().agentConfiguration.librarySwitches.skills).toEqual({});
  });

  it("builds progressive runtime resources: catalog without bodies, on-demand load", async () => {
    const { serviceA, projectIdA } = fixture();
    await serviceA.saveInstructions({ projectId: projectIdA, markdown: "Project guidance.", enabled: true });

    await serviceA.saveSkill(projectIdA, {
      name: "icon-design",
      description: "Designs icons.",
      body: "SECRET FULL BODY",
      enabled: true,
      resources: [{ path: "reference/colors.md", contentType: "text/markdown", content: "palette" }],
    });

    const resources = await serviceA.runtimeResources(projectIdA);

    expect(resources.instructions).toBe("Project guidance.");
    expect(resources.skills).toEqual([{ name: "icon-design", description: "Designs icons." }]);
    expect(JSON.stringify(resources.skills)).not.toContain("SECRET FULL BODY");

    await expect(resources.loadSkill("icon-design")).resolves.toMatchObject({
      body: "SECRET FULL BODY",
      resources: [{ path: "reference/colors.md", contentType: "text/markdown" }],
    });
  });

  it("hides every skill from agents while the skill library is switched off", async () => {
    const { serviceA, projectIdA, snapshotA } = fixture();
    await serviceA.saveSkill(projectIdA, { name: "icon-design", description: "Designs icons.", body: "Body", enabled: true, resources: [] });

    expect(await serviceA.isSkillsEnabled(projectIdA)).toBe(true);
    expect(await serviceA.setSkillsEnabled(projectIdA, false)).toBe(false);
    expect(snapshotA().agentConfiguration.skillsEnabled).toBe(false);

    const resources = await serviceA.runtimeResources(projectIdA);

    expect(resources.skills).toEqual([]);
    expect(ProjectResourceToolFactory.create(resources).map((tool) => tool.name)).toEqual([]);
    await expect(resources.loadSkill("icon-design")).resolves.toBeNull();
    expect((await serviceA.diagnostics(projectIdA)).skillToolsAvailable).toBe(false);
    expect(await serviceA.listSkills(projectIdA)).toHaveLength(1);

    await serviceA.setSkillsEnabled(projectIdA, true);
    expect((await serviceA.runtimeResources(projectIdA)).skills).toEqual([{ name: "icon-design", description: "Designs icons." }]);
  });

  it("keeps instructions and the project's skill switches through a file round-trip, never the shared skill", async () => {
    const { serviceA, projectIdA, snapshotA } = fixture();
    await serviceA.saveInstructions({ projectId: projectIdA, markdown: "Project guidance.", enabled: true });
    await serviceA.saveSkill(projectIdA, { name: "icon-design", description: "Designs icons.", body: "Body", enabled: true, resources: [] });
    await serviceA.setSkillEnabled(projectIdA, "icon-design", false);

    const restored = ProjectFileSerializer.fromEntries(ProjectFileSerializer.toEntries(snapshotA()), "2026-01-01T00:00:00.000Z");

    expect(restored.agentConfiguration.instructions.markdown).toBe("Project guidance.");
    expect(restored.agentConfiguration.skills).toEqual([]);
    expect(restored.agentConfiguration.librarySwitches).toEqual(snapshotA().agentConfiguration.librarySwitches);
  });

  it("discloses resources only for enabled skills and confirmed paths", async () => {
    const { serviceA, projectIdA } = fixture();

    await serviceA.saveSkill(projectIdA, {
      name: "icon-design",
      description: "Designs icons.",
      body: "Body",
      enabled: true,
      resources: [{ path: "reference/colors.md", contentType: "text/markdown", content: "palette" }],
    });

    const resources = await serviceA.runtimeResources(projectIdA);

    await expect(resources.readSkillResource("icon-design", "reference/colors.md")).resolves.toMatchObject({
      path: "reference/colors.md",
      content: "palette",
    });

    await expect(resources.readSkillResource("icon-design", "../secrets.md")).resolves.toBeNull();
    await expect(resources.readSkillResource("icon-design", "reference/missing.md")).resolves.toBeNull();
    await expect(resources.readSkillResource("other-skill", "reference/colors.md")).resolves.toBeNull();

    await serviceA.setSkillEnabled(projectIdA, "icon-design", false);
    const disabled = await serviceA.runtimeResources(projectIdA);
    await expect(disabled.loadSkill("icon-design")).resolves.toBeNull();
    await expect(disabled.readSkillResource("icon-design", "reference/colors.md")).resolves.toBeNull();
  });
});
