// @vitest-environment jsdom
import type { StreamFn } from "@earendil-works/pi-agent-core";
import { createModels, getCurrentSystemPrompt, getCurrentTools, type TranscriptContext } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ChatReferencePins } from "@/Application/Chat/Interfaces/ChatReferencePins";
import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { createDocumentAgentRuntime } from "@/Views/Models/Chat/Runtime/DocumentAgentRuntime";

import { MemoryProjectAccessor } from "@test/Fakes/MemoryProjectAccessor";
import { pngImage } from "@test/Fakes/ReferenceImageFixtures";

function fakeRuntime(responses: Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0]): PiModelRuntime
{
  const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: true, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses(responses);
  const streamFn: StreamFn = (model, context, options) => models.streamSimple(model, context, options);

  return {
    streamFn,
    resolveModel: () => Promise.resolve(faux.getModel()),
    supportedThinkingLevels: () => ["off"],
    clampThinkingLevel: (_model, level) => level,
    thinkingBudgets: () => Promise.resolve(undefined),
  };
}

async function fixture(project: EditorProjectContext | null = null): Promise<{
  readonly bridge: MockNativeBridge;
  readonly session: EditorSession;
  readonly coordinator: ProjectTransactionCoordinator;
  readonly frameA: FrameId;
  readonly frameB: FrameId;
  readonly dispose: () => Promise<void>;
}>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const service = HomeServiceFactory.create(bridge, persistence);
  const session = service.workflows.createNewDocument({ width: 320, height: 180, units: "px" }, project);
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
  const packId = coordinator.state.packs[0]?.id;

  if (packId === undefined) {
    throw new Error("expected one pack");
  }

  const frameA = coordinator.state.packs[0]?.frameOrder[0];

  if (frameA === undefined) {
    throw new Error("expected one frame");
  }

  const created = FrameCrudService.createFrame(coordinator, { packId, activeFrameId: frameA });

  if (created.frameId === null) {
    throw new Error("expected a second frame");
  }

  return {
    bridge,
    session,
    coordinator,
    frameA,
    frameB: created.frameId,
    dispose: async () => {
      session.dispose();
      service.dispose();
      await persistence.close();
    },
  };
}

function scopedContext(coordinator: ProjectTransactionCoordinator, projectRevision: number): ScopedAgentRunContext
{
  const packId = coordinator.state.packs[0]?.id;

  if (packId === undefined) {
    throw new Error("expected one pack");
  }

  return {
    projectId: "project-1",
    packId,
    packName: "Pack 1",
    projectRevision,
    frames: coordinator.state.frames
      .filter((frame) => frame.packId === packId)
      .map((frame) => ({
        id: frame.id,
        packId: frame.packId,
        name: frame.name,
        width: frame.rect.width,
        height: frame.rect.height,
        layerCount: 0,
        topLayerNames: [],
      })),
    engineFor: (id) => {
      try {
        return coordinator.adapterFor(id as FrameId).engine;
      } catch {
        return null;
      }
    },
    coordinator: () => coordinator,
  };
}

describe("PiDocumentAgentRunner scoped runs", () => {
  it("keys the run to the pack scope", async () => {
    const { bridge, session, coordinator, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime: fakeRuntime([]),
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => scopedContext(coordinator, coordinator.revision),
    });

    expect(runner.contextKeyFor("chat-9"))?.toContain("project:project-1/pack:");
    expect(runner.contextKeyFor("chat-9"))?.toContain("/chat:chat-9");

    await dispose();
  });

  it("routes a pack-chat mention mutation to the mentioned frame engine", async () => {
    const { bridge, session, coordinator, frameA, frameB, dispose } = await fixture();
    const engineA = coordinator.adapterFor(frameA).engine;
    const engineB = coordinator.adapterFor(frameB).engine;
    const revisionA = engineA.revision;
    const revisionB = engineB.revision;

    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("create_layer", {
        frameId: frameB,
        name: "Star",
        svg: '<g><circle id="star-core" cx="10" cy="10" r="5" fill="#FFD23F"/></g>',
        parameters: [{ id: "star-color", name: "Star", kind: "color", element: "star-core" }],
      })),
      fauxAssistantMessage("Created the star."),
    ]);

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => scopedContext(coordinator, coordinator.revision),
    });

    const events: NoSvgAgentEvent[] = [];

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: `Add a star to :frame[Second]{frameId=${frameB}}.`,
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event),
    });

    expect(outcome.result.outcome).toBe("completed");
    expect(engineB.revision).toBe(revisionB + 1);
    expect(engineA.revision).toBe(revisionA);
    expect(session.engine.revision).toBe(1);

    await dispose();
  });

  it("rejects forged cross-pack frame ids fail-closed", async () => {
    const { bridge, session, coordinator, frameA, dispose } = await fixture();
    const engineA = coordinator.adapterFor(frameA).engine;
    const revisionA = engineA.revision;

    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("get_document_summary", { frameId: "frame-other-pack" })),
      fauxAssistantMessage("Could not read that."),
    ]);

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => scopedContext(coordinator, coordinator.revision),
    });

    const events: NoSvgAgentEvent[] = [];

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "Summarize the other pack frame.",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event),
    });

    expect(outcome.result.outcome).toBe("completed");
    expect(engineA.revision).toBe(revisionA);
    expect(events.some((event) => event.type === "tool-result" && event.toolName === "get_document_summary" && event.category === "error")).toBe(true);

    await dispose();
  });

  it("fails a tool call closed once another project replaces the run's mid-stream", async () => {
    const { bridge, session, coordinator, frameA, dispose } = await fixture();
    const engineA = coordinator.adapterFor(frameA).engine;
    const revisionA = engineA.revision;

    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("create_layer", {
        frameId: frameA,
        name: "Square",
        svg: '<rect id="sq" width="10" height="10"/>',
        parameters: [],
      })),
      fauxAssistantMessage("Created the square."),
    ]);

    let activeProjectId: string | null = null;

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => {
        const context = scopedContext(coordinator, coordinator.revision);

        return { ...context, projectId: activeProjectId ?? context.projectId };
      },
    });

    const events: NoSvgAgentEvent[] = [];

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "Add a square.",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => {
        events.push(event);

        if (event.type === "tool-requested" && event.toolName === "create_layer") {
          activeProjectId = "another-project";
        }
      },
    });

    expect(outcome.result.outcome).toBe("cancelled");
    expect(engineA.revision).toBe(revisionA);
    expect(events.some((event) => event.type === "tool-requested" && event.toolName === "create_layer")).toBe(true);
    expect(events.some((event) => event.type === "tool-execution-started")).toBe(false);
    expect(events.some((event) => event.type === "tool-result")).toBe(false);

    await dispose();
  });

  it("keeps working when the camera follow switches the active frame session", async () => {
    const { bridge, session, coordinator, frameA, frameB, dispose } = await fixture();
    const engineA = coordinator.adapterFor(frameA).engine;
    const engineB = coordinator.adapterFor(frameB).engine;
    const revisionA = engineA.revision;
    const revisionB = engineB.revision;

    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("create_layer", {
        frameId: frameB,
        name: "Snow",
        svg: '<rect id="snow" width="10" height="10" fill="#FFFFFF"/>',
        parameters: [{ id: "snow-color", name: "Snow", kind: "color", element: "snow" }],
      })),
      fauxAssistantMessage(fauxToolCall("create_layer", {
        frameId: frameA,
        name: "Sky",
        svg: '<rect id="sky" width="10" height="10" fill="#9CC9EE"/>',
        parameters: [{ id: "sky-color", name: "Sky", kind: "color", element: "sky" }],
      })),
      fauxAssistantMessage("Added snow and sky."),
    ]);

    let liveSession: EditorSession = session;

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => liveSession,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => scopedContext(coordinator, coordinator.revision),
      onAgentFocus: (signal) => {
        liveSession = { ...session, documentId: signal.frameId as EditorSession["documentId"] };
      },
    });

    const events: NoSvgAgentEvent[] = [];

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "Make it wintry.",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event),
    });

    expect(outcome.result.outcome).toBe("completed");
    expect(outcome.result.finalText).toContain("Added snow and sky.");
    expect(engineB.revision).toBe(revisionB + 1);
    expect(engineA.revision).toBe(revisionA + 1);
    expect(events.filter((event) => event.type === "tool-result" && event.category === "mutation")).toHaveLength(2);

    await dispose();
  });

  it("pins reference tools per chat and keeps them for a chat whose library was switched off", async () => {
    const { bridge, session, coordinator, dispose } = await fixture({ id: "project-1", name: "Refs" });
    const library = new ProjectReferenceLibraryService(new MemoryProjectAccessor(), { now: () => "2026-09-17T00:00:00.000Z", newId: () => "ref-1" });
    library.setEnabled(true);
    library.create({ name: "Cat style", description: "Warm cat", image: pngImage() });

    const resources: AgentProjectResources = {
      instructions: "",
      skills: [],
      loadSkill: () => Promise.resolve(null),
      readSkillResource: () => Promise.resolve(null),
      references: { isEnabled: () => library.isEnabled(), list: (request) => library.search(request), load: (name) => library.findByName(name) },
    };

    const pinned = new Map<string, boolean>();

    const referencePins: ChatReferencePins = {
      get: (_scope, chatId) => Promise.resolve(pinned.get(chatId) ?? null),
      set: (_scope, chatId, value) => {
        pinned.set(chatId, value);

        return Promise.resolve();
      },
    };

    const seen: { tools: string[]; prompt: string }[] = [];

    const record = (context: TranscriptContext): void => {
      seen.push({ tools: getCurrentTools(context.messages).map((tool) => tool.name), prompt: getCurrentSystemPrompt(context.messages) });
    };

    const piModelRuntime = fakeRuntime([
      (context) => {
        record(context);

        return fauxAssistantMessage(fauxToolCall("get_reference", { name: "Cat style" }));
      },
      fauxAssistantMessage("Looked at it."),
      (context) => {
        record(context);

        return fauxAssistantMessage(fauxToolCall("get_reference", { name: "Cat style" }));
      },
      fauxAssistantMessage("References are off."),
      (context) => {
        record(context);

        return fauxAssistantMessage("No references here.");
      },
    ]);

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => scopedContext(coordinator, coordinator.revision),
      getProjectAgentResources: () => Promise.resolve(resources),
      referencePins,
    });

    const run = async (chatId: string, history: number): Promise<NoSvgAgentEvent[]> => {
      const events: NoSvgAgentEvent[] = [];
      const earlier = Array.from({ length: history }, (_, index) => ({ id: `u-${index}`, role: "user" as const, text: "earlier", attachments: [], createdAt: "2026-09-17T00:00:00.000Z" }));

      await runner.runTurn({
        chatId,
        prompt: "Draw the cat.",
        profileId: "profile-1",
        modelId: "faux-model",
        reasoningEffort: null,
        images: [],
        history: earlier,
        signal: new AbortController().signal,
        onEvent: (event) => events.push(event),
      });

      return events;
    };

    const referenceResult = (events: readonly NoSvgAgentEvent[]) => events.find((event) => event.type === "tool-result" && event.toolName === "get_reference");

    const first = await run("chat-refs", 0);
    expect(seen[0]?.tools).toEqual(expect.arrayContaining(["list_references", "get_reference"]));
    expect(seen[0]?.prompt).toContain("# References");
    expect(referenceResult(first)).toMatchObject({ category: "read" });
    expect(pinned.get("chat-refs")).toBe(true);

    library.setEnabled(false);
    const second = await run("chat-refs", 2);
    expect(seen[1]?.tools).toEqual(seen[0]?.tools);
    expect(seen[1]?.prompt).toBe(seen[0]?.prompt);
    expect(referenceResult(second)).toMatchObject({ category: "error" });

    await run("chat-plain", 0);
    expect(seen[2]?.tools).not.toContain("list_references");
    expect(seen[2]?.prompt).not.toContain("# References");
    expect(pinned.get("chat-plain")).toBe(false);

    await dispose();
  });
});
