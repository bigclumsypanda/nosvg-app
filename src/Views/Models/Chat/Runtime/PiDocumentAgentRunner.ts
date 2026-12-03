import { AgentFocusTracker } from "@/Application/Agents/Focus/Models/AgentFocusTracker";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { AgentConfigFactory } from "@/Application/Agents/Models/AgentConfigFactory";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import { FrameTargetResolver } from "@/Application/Agents/Models/FrameTargetResolver";
import { LiveRunScope } from "@/Application/Agents/Models/LiveRunScope";
import { ReferenceAdvertisingPolicy } from "@/Application/Agents/Models/ReferenceAdvertisingPolicy";
import { PiAgentEngineFactory } from "@/Application/Agents/Pi/Models/PiAgentEngineFactory";
import { PiConversationSystemPlanner } from "@/Application/Agents/Pi/Models/PiConversationSystemPlanner";
import { PiThinkingLevelMapper } from "@/Application/Agents/Pi/Models/PiThinkingLevelMapper";
import { PiToolAdapter } from "@/Application/Agents/Pi/Models/PiToolAdapter";
import { PiToolPolicy } from "@/Application/Agents/Pi/Models/PiToolPolicy";
import { PiTurnReplayBudget } from "@/Application/Agents/Pi/Models/PiTurnReplayBudget";
import { AgentToolSetFactory } from "@/Application/Agents/Tools/AgentToolSetFactory";
import { AskQuestionTool } from "@/Application/Agents/Tools/Inquiries/AskQuestionTool";
import { OfferOptionsTool } from "@/Application/Agents/Tools/Inquiries/OfferOptionsTool";
import { NoSvgToolExecutorFactory } from "@/Application/Agents/Tools/NoSvgToolExecutorFactory";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "@/Application/Chat/Config/ReferenceImageDefaults";
import { ChatContextKey } from "@/Application/Chat/Messages/ChatContextKey";
import { ChatScopeKey } from "@/Application/Chat/Messages/ChatScopeKey";
import { CanvasTextMeasurer } from "@/Views/Lib/Fonts/CanvasTextMeasurer";
import { AgentStepRecords } from "../AgentStepRecords";
import type { PiDocumentAgentRunnerDependencies } from "../Interfaces/PiDocumentAgentRunnerDependencies";
import { ChatAttachmentPromptNotes } from "./ChatAttachmentPromptNotes";
import { ChatAttachmentToolSet } from "./ChatAttachmentToolSet";
import { MentionedFileImages } from "./MentionedFileImages";
import { PiPromptBuilder } from "./PiPromptBuilder";
import { PiTurnEventHandler } from "./PiTurnEventHandler";
import { PiTurnReplaySelection } from "./PiTurnReplaySelection";
import { ScopedMentionResolver } from "./ScopedMentionResolver";
import { TurnContextBuilder } from "./TurnContextBuilder";

export function createPiDocumentAgentRunner(dependencies: PiDocumentAgentRunnerDependencies): DocumentAgentRunner
{
  let contextGeneration = 0;
  let activeAbort: (() => void) | null = null;
  let liveTurn: { readonly turnId: string } | null = null;

  const currentScopedContext = (): ScopedAgentRunContext | null => dependencies.getScopedRunContext();

  return {
    kind: "pi" as const,

    contextKeyFor(chatId: string): string | null
    {
      const scoped = currentScopedContext();

      if (scoped !== null) {
        return ChatScopeKey.forScope({ projectId: scoped.projectId, packId: scoped.packId }, chatId);
      }

      const session = dependencies.getSession();

      if (session === null) {
        return null;
      }

      return ChatContextKey.for(session.documentId, chatId);
    },

    switchContext(_chatId: string | null): void
    {
      activeAbort?.();
      contextGeneration += 1;
    },

    abort(): void
    {
      activeAbort?.();
    },

    async runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>
    {
      const session = dependencies.getSession();

      if (session === null) {
        throw new Error("no document is open");
      }

      if (liveTurn !== null) {
        activeAbort?.();
      }

      if (request.profileId.length === 0 || request.modelId.length === 0) {
        throw new Error("the selected model is no longer configured; choose another model");
      }

      const controller = new AbortController();
      const documentGeneration = contextGeneration;
      const turnId = crypto.randomUUID();
      liveTurn = { turnId };
      activeAbort = () => controller.abort();

      const onExternalAbort = (): void => {
        controller.abort();
      };

      request.signal.addEventListener("abort", onExternalAbort, { once: true });

      if (request.signal.aborted) {
        controller.abort();
      }

      try {
        const model = await dependencies.piModelRuntime.resolveModel(request.profileId, request.modelId);

        if (model === null) {
          throw new Error(`provider profile '${request.profileId}' is not configured for model '${request.modelId}'`);
        }

        const project = session.metadata.project;
        const resources = project === null || dependencies.getProjectAgentResources === undefined ? null : await dependencies.getProjectAgentResources(project.id);
        const scoped = currentScopedContext();
        const mentions = scoped === null ? null : ScopedMentionResolver.resolve(request.prompt, scoped, resources?.references ?? null);

        const runScope = scoped === null || mentions === null ? null : LiveRunScope.scope(
          AgentRunScopeModel.capture({
            projectId: scoped.projectId,
            packId: scoped.packId,
            chatId: request.chatId,
            mentionedFrameIds: mentions.mentionedFrameIds,
            projectRevision: scoped.projectRevision,
          }),
          currentScopedContext,
        );

        const liveContext = scoped === null ? null : LiveRunScope.context(scoped, currentScopedContext);

        const documentId = session.documentId;

        let contextKey: string;

        if (runScope === null || scoped === null) {
          contextKey = ChatContextKey.for(documentId, request.chatId);
        } else {
          contextKey = ChatScopeKey.forScope({ projectId: runScope.projectId, packId: runScope.packId }, request.chatId);
        }

        const documentEngine = session.engine;
        const config = AgentConfigFactory.createSvgEditor();

        PiToolPolicy.assertAllowed(config.toolNames);

        const advertiseReferences = await resolveReferenceAdvertising({ dependencies, runScope, request, resources });
        const selection = (): readonly string[] => [...dependencies.getSelectedLayerIds()];
        const textMeasurer = CanvasTextMeasurer.instance();

        const projectFiles = runScope === null ? null : dependencies.getProjectFileTools?.() ?? null;

        const projectFileTools = {
          ...(projectFiles === null ? {} : { projectFiles }),
          ...(dependencies.vectorization === undefined ? {} : { vectorization: dependencies.vectorization }),
        };

        let definitions: readonly NoSvgBoundTool[];

        if (runScope === null || scoped === null) {
          definitions = AgentToolSetFactory.standalone({ engine: documentEngine, renderer: dependencies.bridge, selection, resources, textMeasurer }, dependencies.experiments);
        } else {
          definitions = AgentToolSetFactory.scoped({
            context: liveContext ?? scoped,
            scope: runScope,
            renderer: dependencies.bridge,
            selection,
            resources,
            advertiseReferences,
            textMeasurer,
            ...projectFileTools,
            ...(dependencies.switchPack === undefined ? {} : { switchPack: dependencies.switchPack }),
          }, dependencies.experiments);
        }

        const attachmentTools = ChatAttachmentToolSet.create({ dependencies, request, runScope, scoped, documentEngine, documentId });
        const inquiryTools = dependencies.inquiries === undefined ? [] : [AskQuestionTool.bind(dependencies.inquiries), OfferOptionsTool.bind(dependencies.inquiries)];
        definitions = [...definitions, ...attachmentTools, ...inquiryTools];

        const mcpTools = project === null || dependencies.getProjectMcpTools === undefined ? [] : await dependencies.getProjectMcpTools(project.id);

        if (mcpTools.length > 0) {
          PiToolPolicy.assertAllowed(mcpTools.map((tool) => tool.name));
        }

        const selectionIds = [...dependencies.getSelectedLayerIds()];

        const imageRoom = Math.max(0, DEFAULT_REFERENCE_IMAGE_LIMITS.maxImagesPerTurn - request.images.length);
        const mentionedFiles = mentions === null || projectFiles === null ? { images: [], unattached: [] } : await MentionedFileImages.collect(mentions.mentionedFiles, projectFiles, imageRoom);

        let turnContext: string;

        if (runScope === null || scoped === null || mentions === null) {
          turnContext = TurnContextBuilder.standalone(documentEngine, selectionIds);
        } else {
          turnContext = TurnContextBuilder.scoped({ context: scoped, scope: runScope, mentions, selectionIds, referencesAvailable: advertiseReferences, unattachedFiles: mentionedFiles.unattached });
        }

        let delivered = 0;

        const isCurrent = (): boolean => {
          if (liveTurn?.turnId !== turnId || contextGeneration !== documentGeneration) {
            return false;
          }

          if (runScope === null) {
            return dependencies.getSession()?.documentId === documentId;
          }

          const live = currentScopedContext();

          return live !== null && live.projectId === runScope.projectId;
        };

        const isCurrentOrAbort = (): boolean => {
          const current = isCurrent();

          if (!current) {
            controller.abort();
          }

          return current;
        };

        const base = { agentId: config.agentId, mode: "svg-editor" as const, contextKey, turnId };

        const focus = new AgentFocusTracker(() =>
          runScope === null || liveContext === null ? null : FrameTargetResolver.defaultFrameId(runScope, new Set(liveContext.frames.map((frame) => frame.id)))
        );

        const emit = (event: NoSvgAgentEvent): void => {
          if (!isCurrent()) {
            return;
          }

          delivered += 1;
          request.onEvent(event);

          const signal = dependencies.onAgentFocus === undefined ? null : focus.track(event);

          if (signal === null) {
            return;
          }

          try {
            dependencies.onAgentFocus?.(signal, { kind: "chat", chatId: request.chatId });
          } catch {
          }
        };

        const turnEvents = new PiTurnEventHandler({
          base,
          stepLimit: config.stepLimit,
          profileId: request.profileId,
          modelId: request.modelId,
          emit,
        });

        const executor = NoSvgToolExecutorFactory.create(definitions, {
          contextKey,
          signal: controller.signal,
          isCurrent: isCurrentOrAbort,
          getStepNumber: () => turnEvents.currentStep(),
          currentRevision: (input) => runScope === null || scoped === null ? documentEngine.revision : AgentToolSetFactory.targetRevision(scoped, runScope, input),
          emit,
          createBase: () => ({ ...base }),
          onMutationCommitted: (operationId) => turnEvents.recordCommittedOperation(operationId),
          onToolRecorded: (record) => turnEvents.recordToolCall(record),
        });

        const tools = [...PiToolAdapter.toAgentTools(definitions, executor), ...mcpTools];

        const engine = PiAgentEngineFactory.create({
          streamFn: dependencies.piModelRuntime.streamFn,
          allowedToolNames: new Set(tools.map((tool) => tool.name)),
        });

        const thinkingLevel = dependencies.piModelRuntime.clampThinkingLevel(model, PiThinkingLevelMapper.fromReasoningEffort(request.reasoningEffort));
        const thinkingBudgets = await dependencies.piModelRuntime.thinkingBudgets(request.profileId, request.modelId);

        const replayed = PiTurnReplaySelection.select(request.history, PiTurnReplayBudget.tokens(model.contextWindow));

        const sections = PiPromptBuilder.systemSections(config, resources, {
          scoped: runScope !== null,
          advertiseReferences,
          chatAttachments: attachmentTools.length > 0,
          inquiries: inquiryTools.length > 0,
          projectFiles: projectFiles !== null,
          experimentInstructions: dependencies.experiments?.instructions() ?? [],
        });

        const system = PiConversationSystemPlanner.plan({ stored: PiPromptBuilder.conversationSystem(request.history), sections, tools, now: Date.now() });

        try {
          for await (
            const event of engine.run({
              systemPrompt: Object.values(sections).join("\n\n"),
              system,
              droppedTurns: PiTurnReplaySelection.dropped(request.history, replayed),
              history: PiPromptBuilder.history(request.history, replayed),
              prompt: TurnContextBuilder.attach(turnContext, ChatAttachmentPromptNotes.compose(request.prompt, request.attachments ?? [])),
              images: [...request.images, ...mentionedFiles.images],
              model,
              thinkingLevel,
              ...(thinkingBudgets === undefined ? {} : { thinkingBudgets }),
              tools,
              sessionId: contextKey,
              maxSteps: config.stepLimit,
              abortSignal: controller.signal,
            })
          ) {
            if (event.type === "cancelled" || isCurrent()) {
              turnEvents.handle(event);
            }
          }
        } catch (error) {
          if (contextGeneration === documentGeneration) {
            turnEvents.handleFatalError(error);
          }
        }

        const result: NoSvgAgentRunResult = {
          outcome: turnEvents.outcome,
          finalText: turnEvents.finalText,
          steps: AgentStepRecords.build(turnEvents.stepTextByStep, turnEvents.stepToolCallsByStep),
          committedOperationIds: [...turnEvents.committedOperationIds],
          eventsDelivered: delivered,
          ...(turnEvents.truncated ? { truncated: true } : {}),
          ...(turnEvents.failureMessage === null ? {} : { message: turnEvents.failureMessage }),
        };

        return { runId: turnId, result };
      } finally {
        request.signal.removeEventListener("abort", onExternalAbort);

        if (liveTurn?.turnId === turnId) {
          liveTurn = null;
          activeAbort = null;
        }
      }
    },
  };
}

async function resolveReferenceAdvertising(input: {
  readonly dependencies: PiDocumentAgentRunnerDependencies;
  readonly runScope: AgentRunScope | null;
  readonly request: DocumentAgentTurnRequest;
  readonly resources: AgentProjectResources | null;
}): Promise<boolean>
{
  const { dependencies, runScope, request } = input;
  const references = input.resources?.references ?? null;
  const pins = dependencies.referencePins;

  if (runScope === null || references === null || pins === undefined) {
    return false;
  }

  const scope = { projectId: runScope.projectId, packId: runScope.packId };

  const decision = ReferenceAdvertisingPolicy.decide({
    pinned: await pins.get(scope, request.chatId),
    isNewChat: request.history.length === 0,
    enabled: references.isEnabled(),
  });

  if (decision.pin !== null) {
    await pins.set(scope, request.chatId, decision.pin);
  }

  return decision.advertise;
}
