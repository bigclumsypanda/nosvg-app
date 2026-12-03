import { describe, expect, it } from "vitest";

import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

describe("ProjectFileSerializer", () => {
  it("round-trips packs, frames, order, coords, SVG and agent settings", () => {
    const project = ProjectFileFactory.create({ frameName: "Hero", name: "Site", packName: "Main" });

    const withAgent = {
      ...project,
      agentConfiguration: {
        instructions: { enabled: true, markdown: "# Guide", updatedAt: "2026-09-16T00:00:00.000Z" },
        mcpServers: [],
        librarySwitches: { skills: { "shared-skill": false }, mcpServers: {} },
        references: { enabled: false, items: [] },
        skillsEnabled: false,
        skills: [
          {
            bodyMarkdown: "Do things",
            createdAt: "2026-09-16T00:00:00.000Z",
            description: "Helper",
            enabled: true,
            id: "skill-1",
            name: "helper",
            position: 0,
            resources: [],
            updatedAt: "2026-09-16T00:00:00.000Z",
          },
        ],
      },
    };

    const entries = ProjectFileSerializer.toEntries(withAgent);
    const restored = ProjectFileSerializer.fromEntries(entries, "2026-09-16T00:00:00.000Z");

    expect(restored.id).toEqual(withAgent.id);
    expect(restored.name).toEqual("Site");
    expect(restored.packs.map((pack) => pack.name)).toEqual(["Main"]);
    expect(restored.frames.map((frame) => frame.name)).toEqual(["Hero"]);
    expect(restored.frames[0]?.rect).toEqual(withAgent.frames[0]?.rect);
    expect(restored.frames[0]?.content.artwork).toEqual(withAgent.frames[0]?.content.artwork);
    expect(restored.agentConfiguration.instructions.markdown).toEqual("# Guide");
    expect(restored.agentConfiguration.skills.map((skill) => skill.name)).toEqual(["helper"]);
    expect(restored.agentConfiguration.skillsEnabled).toBe(false);
    expect(restored.agentConfiguration.librarySwitches).toEqual({ skills: { "shared-skill": false }, mcpServers: {} });
    expect(entries.agent.settings).toBe('{"skillsEnabled":false,"librarySkills":{"shared-skill":false}}');
  });

  it("starts a new project with skills off, while a project saved without the switch keeps them on", () => {
    const entries = ProjectFileSerializer.toEntries(ProjectFileFactory.create({}));
    const older = { ...entries, agent: { ...entries.agent, settings: null } };

    expect(entries.agent.settings).toBe('{"skillsEnabled":false}');
    expect(ProjectFileSerializer.fromEntries(entries, "2026-09-16T00:00:00.000Z").agentConfiguration.skillsEnabled).toBe(false);
    expect(ProjectFileSerializer.fromEntries(older, "2026-09-16T00:00:00.000Z").agentConfiguration.skillsEnabled).toBe(true);
  });

  it("round-trips multiple packs and frames with stable ids, order and coordinates", () => {
    const first = ProjectFileFactory.create({ frameName: "Hero", name: "Site", packName: "Main" });
    const secondPack = ProjectFileFactory.create({ frameName: "Card", packName: "Archive" });

    const multi = {
      ...first,
      packs: [...first.packs, ...secondPack.packs],
      frames: [
        ...first.frames,
        ...secondPack.frames.map((frame, index) => ({
          ...frame,
          packId: secondPack.packs[0]?.id ?? frame.packId,
          name: index === 0 ? "Card" : `Extra ${index}`,
          rect: { ...frame.rect, x: 900, y: index * 700 },
        })),
      ],
    };

    const ordered = {
      ...multi,
      packs: multi.packs.map((pack, packIndex) => packIndex === 1 ? { ...pack, frameOrder: [...multi.frames.filter((frame) => frame.packId === pack.id).map((frame) => frame.id)] } : pack),
    };

    const restored = ProjectFileSerializer.fromEntries(ProjectFileSerializer.toEntries(ordered), "2026-09-16T00:00:00.000Z");

    expect(restored.packs.map((pack) => pack.name)).toEqual(["Main", "Archive"]);
    expect(restored.packs[1]?.frameOrder).toHaveLength(1);
    expect(restored.frames.map((frame) => frame.name)).toEqual(["Hero", "Card"]);
    expect(restored.frames[1]?.rect).toEqual({ height: 600, width: 800, x: 900, y: 0 });
    expect(restored.frames.map((frame) => frame.id)).toEqual(ordered.frames.map((frame) => frame.id));
  });

  it("round-trips sorting layers and reads a file without them as Default only", () => {
    const project = { ...ProjectFileFactory.create({}), sortingLayers: [{ id: "back", name: "Back" }, { id: "default", name: "Default" }] };
    const entries = ProjectFileSerializer.toEntries(project);

    expect(ProjectFileSerializer.fromEntries(entries, "2026-09-16T00:00:00.000Z").sortingLayers).toEqual(project.sortingLayers);

    const manifest = JSON.parse(entries.manifestJson) as Record<string, unknown>;
    delete manifest["sortingLayers"];
    const withoutList = { ...entries, manifestJson: JSON.stringify(manifest) };

    expect(ProjectFileSerializer.fromEntries(withoutList, "2026-09-16T00:00:00.000Z").sortingLayers).toEqual([{ id: "default", name: "Default" }]);
  });

  it("rejects a sorting layer list with duplicate ids", () => {
    const project = { ...ProjectFileFactory.create({}), sortingLayers: [{ id: "default", name: "Default" }, { id: "default", name: "Again" }] };

    expect(() => ProjectFileSerializer.fromEntries(ProjectFileSerializer.toEntries(project), "2026-09-16T00:00:00.000Z")).toThrow(/duplicate sorting layer id/);
  });

  it("serializes deterministically", () => {
    const project = ProjectFileFactory.create({ now: () => "2026-09-16T00:00:00.000Z" });
    const first = ProjectFileSerializer.toEntries(project);
    const second = ProjectFileSerializer.toEntries(project);

    expect(second.manifestJson).toEqual(first.manifestJson);
    expect(second.frameManifestJson).toEqual(first.frameManifestJson);
  });

  it("rejects orphan frame entries and missing references", () => {
    const project = ProjectFileFactory.create({});
    const entries = ProjectFileSerializer.toEntries(project);

    const orphan = {
      ...entries,
      frameArtwork: { ...entries.frameArtwork, orphan: "<svg></svg>" },
      frameManifestJson: { ...entries.frameManifestJson, orphan: "{}" },
    };

    expect(() => ProjectFileSerializer.fromEntries(orphan, "2026-09-16T00:00:00.000Z")).toThrow(/orphan frame entry/);
  });

  it("rejects the legacy single-document format explicitly", () => {
    const project = ProjectFileFactory.create({});
    const entries = ProjectFileSerializer.toEntries(project);
    const legacy = { ...entries, manifestJson: JSON.stringify({ format: { id: "nosvg/document", version: 1 } }) };

    expect(() => ProjectFileSerializer.fromEntries(legacy, "2026-09-16T00:00:00.000Z")).toThrow(/pre-project/);
  });

  it("never writes literal secrets (only stable references travel)", () => {
    const project = ProjectFileFactory.create({});

    const entries = ProjectFileSerializer.toEntries({
      ...project,
      agentConfiguration: {
        ...project.agentConfiguration,
        mcpServers: [
          {
            allowedTools: null,
            authMode: "bearer",
            createdAt: "2026-09-16T00:00:00.000Z",
            deniedTools: [],
            displayName: "Remote",
            enabled: true,
            id: "mcp-1",
            secretRef: "mcp:remote:token",
            stableKey: "remote",
            timeoutMs: 10000,
            transportPolicy: "streamable-http",
            updatedAt: "2026-09-16T00:00:00.000Z",
            url: "https://mcp.example.com/mcp",
          },
        ],
      },
    });

    expect(entries.agent.mcp).toContain("mcp:remote:token");
    expect(entries.agent.mcp).not.toContain("sk-");
  });

  it("rejects a bearer token embedded in MCP config at write time, not just on reopen", () => {
    const project = ProjectFileFactory.create({});

    const withEmbeddedToken = {
      ...project,
      agentConfiguration: {
        ...project.agentConfiguration,
        mcpServers: [
          {
            allowedTools: null,
            authMode: "bearer" as const,
            createdAt: "2026-09-16T00:00:00.000Z",
            deniedTools: [],
            displayName: "Remote",
            enabled: true,
            id: "mcp-1",
            secretRef: "mcp:remote:token",
            stableKey: "remote",
            timeoutMs: 10000,
            transportPolicy: "streamable-http" as const,
            updatedAt: "2026-09-16T00:00:00.000Z",
            url: "https://mcp.example.com/mcp?authorization=Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
          },
        ],
      },
    };

    expect(() => ProjectFileSerializer.toEntries(withEmbeddedToken)).toThrow(/literal tokens/);
  });

  it("round-trips the file library at format 3 and keeps a project without files at format 2", () => {
    const project = ProjectFileFactory.create({});
    const logo = { id: "faaaaaaaaaaaa", name: "Logo.svg", mediaType: "image/svg+xml", sizeBytes: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00.000Z" };
    const withFiles = { ...project, files: [logo] };
    const entries = ProjectFileSerializer.toEntries(withFiles);
    const version = (json: string): unknown => (JSON.parse(json) as { readonly format: { readonly version: unknown } }).format.version;

    expect(ProjectFileSerializer.fromEntries(entries, "2026-10-16T00:00:00.000Z").files).toEqual([logo]);
    expect(version(entries.manifestJson)).toBe(3);
    expect(ProjectFileSerializer.toEntries(project).filesIndex).toBeNull();
    expect(version(ProjectFileSerializer.toEntries(project).manifestJson)).toBe(2);
  });

  it("rejects a file index whose names, types or contents a library cannot hold", () => {
    const entries = ProjectFileSerializer.toEntries(ProjectFileFactory.create({}));
    const record = { id: "faaaaaaaaaaaa", name: "Logo.svg", type: "image/svg+xml", size: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00.000Z" };
    const open = (index: unknown): unknown => ProjectFileSerializer.fromEntries({ ...entries, filesIndex: JSON.stringify(index) }, "2026-10-16T00:00:00.000Z");

    expect(() => open([{ ...record, name: "Logo.png" }])).toThrow();
    expect(() => open([record, { ...record, id: "faaaaaaaaaaaaa", name: "Copy.svg" }])).toThrow();
    expect(() => open([{ ...record, id: "fbbbbbbbbbbbb" }])).toThrow();
    expect(() => open([{ ...record, extra: true }])).toThrow();
    expect(() => open({ files: [] })).toThrow();
  });

  it("round-trips the reference library and writes nothing for an untouched one", () => {
    const project = ProjectFileFactory.create({});

    expect(ProjectFileSerializer.toEntries(project).agent.referencesIndex).toBeNull();

    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

    const withReferences = {
      ...project,
      agentConfiguration: {
        ...project.agentConfiguration,
        references: {
          enabled: true,
          items: [{
            createdAt: "2026-09-16T00:00:00.000Z",
            data: png,
            description: "Warm cartoon palette",
            height: 64,
            id: "ref-1",
            mediaType: "image/png" as const,
            name: "Cat style",
            position: 0,
            updatedAt: "2026-09-16T00:00:00.000Z",
            width: 32,
          }],
        },
      },
    };

    const entries = ProjectFileSerializer.toEntries(withReferences);

    expect(Object.keys(entries.agent.referenceImages)).toEqual(["ref-1.png"]);
    expect(ProjectFileSerializer.fromEntries(entries, "2026-09-17T00:00:00.000Z").agentConfiguration.references).toEqual(withReferences.agentConfiguration.references);
  });

  it("persists disabled project instructions and writes nothing while they are enabled", () => {
    const created = ProjectFileFactory.create({});
    const project = { ...created, agentConfiguration: { ...created.agentConfiguration, skillsEnabled: true } };

    expect(ProjectFileSerializer.toEntries(project).agent.settings).toBeNull();

    for (const markdown of ["# Guide", ""]) {
      const disabled = {
        ...project,
        agentConfiguration: { ...project.agentConfiguration, instructions: { enabled: false, markdown, updatedAt: null } },
      };

      const entries = ProjectFileSerializer.toEntries(disabled);
      const restored = ProjectFileSerializer.fromEntries(entries, "2026-09-17T00:00:00.000Z");

      expect(entries.agent.settings).toBe(JSON.stringify({ instructionsEnabled: false }));
      expect(restored.agentConfiguration.instructions).toMatchObject({ enabled: false, markdown });
    }

    const broken = { ...ProjectFileSerializer.toEntries(project), agent: { ...ProjectFileSerializer.toEntries(project).agent, settings: "{" } };
    expect(ProjectFileSerializer.fromEntries(broken, "2026-09-17T00:00:00.000Z").agentConfiguration.instructions.enabled).toBe(true);
  });
});
