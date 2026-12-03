import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import { FrameTargetResolver } from "@/Application/Agents/Models/FrameTargetResolver";
import { LiveRunScope } from "@/Application/Agents/Models/LiveRunScope";
import { AgentToolSetFactory } from "@/Application/Agents/Tools/AgentToolSetFactory";
import { ChatContextKey } from "@/Application/Chat/Messages/ChatContextKey";
import { ChatScopeKey } from "@/Application/Chat/Messages/ChatScopeKey";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { MCP_SERVER_CHAT_ID, MCP_SERVER_OPENING_MESSAGE } from "@/Application/McpServer/Config/McpServerConfig";
import type { McpExportToolDependencies } from "@/Application/McpServer/Interfaces/McpExportToolDependencies";
import type { McpProjectFileStore } from "@/Application/McpServer/Interfaces/McpProjectFileStore";
import type { McpServerToolSet } from "@/Application/McpServer/Interfaces/McpServerToolSet";
import { McpAddProjectFileTool } from "@/Application/McpServer/Models/McpAddProjectFileTool";
import { McpExportFrameTool } from "@/Application/McpServer/Models/McpExportFrameTool";
import { McpProjectContextTool } from "@/Application/McpServer/Models/McpProjectContextTool";
import { McpProjectFileLine } from "@/Application/McpServer/Models/McpProjectFileLine";
import { McpProjectLifecycleTools } from "@/Application/McpServer/Models/McpProjectLifecycleTools";
import { McpServerUnavailableToolSet } from "@/Application/McpServer/Models/McpServerUnavailableToolSet";
import type { McpExportTargetResult } from "@/Application/McpServer/Types/McpExportTargetResult";
import { CanvasTextMeasurer } from "@/Views/Lib/Fonts/CanvasTextMeasurer";

import type { McpServerToolSetProviderDependencies } from "../Interfaces/McpServerToolSetProviderDependencies";
import type { ProjectPromptOptions } from "../Runtime/Interfaces/ProjectPromptOptions";
import { PiPromptBuilder } from "../Runtime/PiPromptBuilder";
import { TurnContextBuilder } from "../Runtime/TurnContextBuilder";

import { NO_MENTIONS } from "./Config/McpServerToolSetConfig";

export class McpServerToolSetProvider
{
  private readonly dependencies: McpServerToolSetProviderDependencies;

  constructor(dependencies: McpServerToolSetProviderDependencies)
  {
    this.dependencies = dependencies;
  }

  async resolve(): Promise<McpServerToolSet>
  {
    const lifecycle = this.dependencies.lifecycle;
    const projectTools = lifecycle === undefined ? [] : McpProjectLifecycleTools.bind(lifecycle);

    if (this.dependencies.isOpening?.() === true) {
      return McpServerUnavailableToolSet.create({
        message: MCP_SERVER_OPENING_MESSAGE,
        projectTools: projectTools.map((tool) => McpServerUnavailableToolSet.refusing(tool, MCP_SERVER_OPENING_MESSAGE)),
      });
    }

    const scoped = this.dependencies.getScopedRunContext();

    if (scoped !== null) {
      return this.scoped(scoped, await this.resources(scoped.projectId), projectTools);
    }

    const session = this.dependencies.getSession();

    if (session !== null) {
      return this.standalone(session, await this.resources(session.metadata.project?.id ?? null), projectTools);
    }

    return McpServerUnavailableToolSet.create({ ...(lifecycle === undefined ? {} : { describe: () => Promise.resolve(McpProjectFileLine.start(lifecycle)) }), projectTools });
  }

  private scoped(captured: ScopedAgentRunContext, resources: AgentProjectResources | null, projectTools: readonly NoSvgBoundTool[]): McpServerToolSet
  {
    const live = (): ScopedAgentRunContext | null => this.dependencies.getScopedRunContext();
    const context = LiveRunScope.context(captured, live);

    const scope = LiveRunScope.scope(
      AgentRunScopeModel.capture({ projectId: captured.projectId, packId: captured.packId, chatId: MCP_SERVER_CHAT_ID, projectRevision: captured.projectRevision }),
      live,
    );

    const advertiseReferences = resources?.references?.isEnabled() ?? false;

    const describe = (): Promise<string> => {
      const live = this.dependencies.getScopedRunContext() ?? context;
      const turnContext = TurnContextBuilder.scoped({ context: live, scope, mentions: NO_MENTIONS, selectionIds: this.selection(), referencesAvailable: advertiseReferences });

      return Promise.resolve([turnContext, ...this.projectFile(), ...PiPromptBuilder.projectSections(resources, this.promptOptions(advertiseReferences)), ...this.projectServers()].join("\n\n"));
    };

    const projectFiles = this.dependencies.getProjectFileTools?.() ?? null;

    const tools = AgentToolSetFactory.scoped({
      context,
      scope,
      renderer: this.dependencies.renderer,
      selection: () => this.selection(),
      resources,
      advertiseReferences,
      textMeasurer: CanvasTextMeasurer.instance(),
      ...(projectFiles === null ? {} : { projectFiles }),
      ...(this.dependencies.vectorization === undefined ? {} : { vectorization: this.dependencies.vectorization }),
      ...(this.dependencies.switchPack === undefined ? {} : { switchPack: this.dependencies.switchPack }),
    }, this.dependencies.experiments);

    const exports: McpExportToolDependencies = {
      renderer: this.dependencies.renderer,
      resolveTarget: (frameId) => McpServerToolSetProvider.exportTarget(context, scope, frameId),
      store: () => this.store(),
    };

    return {
      tools: [
        McpProjectContextTool.bind(describe),
        McpExportFrameTool.bind(exports),
        McpExportFrameTool.bindToProject(exports),
        McpAddProjectFileTool.bind(() => this.store()),
        ...projectTools,
        ...tools,
      ],
      contextKey: ChatScopeKey.forScope(scope, MCP_SERVER_CHAT_ID),
      isCurrent: () => {
        const current = live();

        return current !== null && current.projectId === scope.projectId;
      },
      currentRevision: (input) => AgentToolSetFactory.targetRevision(context, scope, input),
    };
  }

  private standalone(session: EditorSession, resources: AgentProjectResources | null, projectTools: readonly NoSvgBoundTool[]): McpServerToolSet
  {
    const engine = session.engine;

    const describe = (): Promise<string> => {
      const turnContext = TurnContextBuilder.standalone(engine, this.selection());

      return Promise.resolve([turnContext, ...this.projectFile(), ...PiPromptBuilder.projectSections(resources, this.promptOptions(false)), ...this.projectServers()].join("\n\n"));
    };

    const tools = AgentToolSetFactory.standalone(
      { engine, renderer: this.dependencies.renderer, selection: () => this.selection(), resources, textMeasurer: CanvasTextMeasurer.instance() },
      this.dependencies.experiments,
    );

    const exports: McpExportToolDependencies = {
      renderer: this.dependencies.renderer,
      resolveTarget: () => ({
        ok: true,
        target: {
          frameId: null,
          name: engine.manifest.document.name,
          revision: engine.revision,
          artwork: engine.artwork,
          manifest: engine.manifest,
          sortingLayers: [],
          background: { kind: "transparent" },
        },
      }),
    };

    return {
      tools: [McpProjectContextTool.bind(describe), McpExportFrameTool.bind(exports), McpExportFrameTool.bindToProject(exports), McpAddProjectFileTool.bind(() => null), ...projectTools, ...tools],
      contextKey: ChatContextKey.for(session.documentId, MCP_SERVER_CHAT_ID),
      isCurrent: () => this.dependencies.getSession()?.documentId === session.documentId,
      currentRevision: () => engine.revision,
    };
  }

  private promptOptions(advertiseReferences: boolean): ProjectPromptOptions
  {
    return { advertiseReferences, experimentInstructions: this.dependencies.experiments?.instructions() ?? [] };
  }

  static exportTarget(context: ScopedAgentRunContext, scope: AgentRunScope, frameId: string | undefined): McpExportTargetResult
  {
    const target = FrameTargetResolver.resolve({
      scope,
      packFrameIds: AgentToolSetFactory.livePackFrameIds(context, scope),
      ...(frameId === undefined ? {} : { explicitFrameId: frameId }),
    });

    if (!target.ok) {
      return target;
    }

    const engine = context.engineFor(target.frameId);

    if (engine === null) {
      return { ok: false, error: `frame '${target.frameId}' is not part of the active pack` };
    }

    const project = context.coordinator()?.state;
    const frame = project?.frames.find((candidate) => candidate.id === target.frameId);
    const background = frame?.background.mode === "solid" ? { kind: "solid" as const, color: frame.background.color } : { kind: "transparent" as const };

    return {
      ok: true,
      target: {
        frameId: target.frameId,
        name: frame?.name ?? "Frame",
        revision: engine.revision,
        artwork: engine.artwork,
        manifest: engine.manifest,
        sortingLayers: project?.sortingLayers ?? [],
        background,
      },
    };
  }

  private async resources(projectId: string | null): Promise<AgentProjectResources | null>
  {
    if (projectId === null || this.dependencies.getProjectAgentResources === undefined) {
      return null;
    }

    return this.dependencies.getProjectAgentResources(projectId);
  }

  projectFiles(): ProjectFileToolDependencies | null
  {
    return this.dependencies.getProjectFileTools?.() ?? null;
  }

  private store(): McpProjectFileStore | null
  {
    return this.dependencies.getProjectFileStore?.() ?? null;
  }

  private projectFile(): readonly string[]
  {
    const lifecycle = this.dependencies.lifecycle;

    return lifecycle === undefined ? [] : [McpProjectFileLine.describe(lifecycle)];
  }

  private projectServers(): readonly string[]
  {
    const section = this.dependencies.projectServers?.() ?? null;

    return section === null ? [] : [section];
  }

  private selection(): readonly string[]
  {
    return [...this.dependencies.getSelectedLayerIds()];
  }
}
