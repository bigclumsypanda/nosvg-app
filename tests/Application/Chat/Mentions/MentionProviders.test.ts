import { describe, expect, it } from "vitest";

import { LayerMentionProvider } from "@/Application/Chat/Mentions/Models/LayerMentionProvider";
import { MentionProviderRegistry } from "@/Application/Chat/Mentions/Models/MentionProviderRegistry";
import { MentionTargetId } from "@/Application/Chat/Mentions/Models/MentionTargetId";
import { ProjectMentionRegistryFactory } from "@/Application/Chat/Mentions/Models/ProjectMentionRegistryFactory";
import { ReferenceMentionProvider } from "@/Application/Chat/Mentions/Models/ReferenceMentionProvider";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

const CONTEXT = { projectId: "project-1", packId: "pack-1" };

describe("entity mention providers", () => {
  it("uses a collision-safe composite identity and full semantic path for layers", () => {
    const id = MentionTargetId.forLayer("frame/a", "door::panel");

    const provider = new LayerMentionProvider([{
      id,
      layerId: "door::panel",
      frameId: "frame/a",
      packId: "pack-1",
      name: "Panel",
      path: ["Hero", "Door", "Panel"],
    }]);

    expect(MentionTargetId.parseLayer(id)).toEqual({ frameId: "frame/a", layerId: "door::panel" });
    expect(provider.list(CONTEXT)[0]).toMatchObject({ type: "layer", id, label: "Hero / Door / Panel" });
  });

  it("scopes references to the current project", () => {
    const provider = new ReferenceMentionProvider([
      { id: "ref-1", projectId: "project-1", name: "Bike style", description: "Chrome and leather", width: 1500, height: 1000 },
      { id: "ref-2", projectId: "project-2", name: "Other", description: "", width: 10, height: 10 },
    ]);

    expect(provider.list(CONTEXT)).toEqual([expect.objectContaining({ id: "ref-1", type: "reference", label: "Bike style" })]);
    expect(provider.resolve("ref-2", CONTEXT)?.inScope).toBe(false);
  });

  it("projects nested semantic layers from the project source of truth", () => {
    const { service, packId } = openProjectWithFrame({ content: { manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK } });
    const project = service.current();

    if (project === null) {
      throw new Error("expected an open project");
    }

    const registry = ProjectMentionRegistryFactory.create(project);
    const items = registry.list({ projectId: project.id, packId });

    expect(items).toContainEqual(expect.objectContaining({ type: "frame", label: "Frame 1" }));
    expect(items).toContainEqual(expect.objectContaining({ type: "layer", label: "Frame 1 / Wall / Door" }));
  });

  it("aggregates providers through one registry extension point", () => {
    const registry = new MentionProviderRegistry([
      new ReferenceMentionProvider([{ id: "ref-1", projectId: "project-1", name: "Style", description: "", width: 20, height: 10 }]),
    ]);

    expect(registry.supports("reference")).toBe(true);
    expect(registry.resolve("reference", "ref-1", CONTEXT)).toMatchObject({ inScope: true, item: { label: "Style" } });
  });
});
