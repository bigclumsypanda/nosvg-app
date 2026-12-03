import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { ImageSourcePlacerDependencies } from "../Interfaces/ImageSourcePlacerDependencies";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { ScopedAgentRunContext } from "../Interfaces/ScopedAgentRunContext";
import type { ScopedToolSetDependencies } from "../Interfaces/ScopedToolSetDependencies";
import type { StandaloneToolSetDependencies } from "../Interfaces/StandaloneToolSetDependencies";
import type { ExperimentalAgentFeatures } from "../Models/ExperimentalAgentFeatures";
import { FrameTargetResolver } from "../Models/FrameTargetResolver";
import { ScopedFrameRouting } from "../Models/ScopedFrameRouting";
import { DocumentMutationToolFactory } from "./DocumentMutationToolFactory";
import { DocumentReadToolFactory } from "./DocumentReadToolFactory";
import { FrameGeometryToolFactory } from "./FrameGeometryToolFactory";
import { FrameLifecycleToolFactory } from "./FrameLifecycleToolFactory";
import { FrameManagementToolRegistry } from "./FrameManagementToolRegistry";
import { FrameQueryToolFactory } from "./FrameQueryToolFactory";
import { NoSvgDocumentToolRegistry } from "./NoSvgDocumentToolRegistry";
import { PackToolFactory } from "./PackToolFactory";
import { ProjectFileToolFactory } from "./ProjectFileToolFactory";
import { ProjectResourceToolFactory } from "./ProjectResourceToolFactory";
import { ScopedSvgToolFactory } from "./ScopedSvgToolFactory";
import { SortingLayerToolFactory } from "./SortingLayerToolFactory";

export class AgentToolSetFactory
{
  static standalone(dependencies: StandaloneToolSetDependencies, experiments?: ExperimentalAgentFeatures): readonly NoSvgBoundTool[]
  {
    const engine = dependencies.engine;

    const readHandlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({ revision: engine.revision, manifest: engine.manifest, artwork: engine.artwork }),
      },
      renderer: dependencies.renderer,
      selection: dependencies.selection,
    });

    const mutationHandlers = DocumentMutationToolFactory.create({ engine, ...(dependencies.textMeasurer === undefined ? {} : { textMeasurer: dependencies.textMeasurer }) });

    return [
      ...NoSvgDocumentToolRegistry.createDocumentTools({ ...readHandlers, ...mutationHandlers }),
      ...ProjectResourceToolFactory.create(dependencies.resources),
      ...(experiments?.tools({ kind: "standalone", dependencies }) ?? []),
    ];
  }

  static scoped(dependencies: ScopedToolSetDependencies, experiments?: ExperimentalAgentFeatures): readonly NoSvgBoundTool[]
  {
    const { context, scope } = dependencies;
    const packFrameIds = (): ReadonlySet<string> => AgentToolSetFactory.livePackFrameIds(context, scope);
    const frameDependencies = { scope, coordinator: context.coordinator, packFrameIds, ...(dependencies.switchPack === undefined ? {} : { switchPack: dependencies.switchPack }) };

    const svgHandlers = ScopedSvgToolFactory.create({
      scope,
      packFrameIds,
      engineFor: context.engineFor,
      renderer: dependencies.renderer,
      selection: dependencies.selection,
      sortingLayers: () => context.coordinator()?.state.sortingLayers ?? [],
      noteFrameCommit: (frameId, summary) => {
        context.coordinator()?.noteFrameCommit(frameId as FrameId, summary);
      },
      duplicateFrame: (frameId) => AgentToolSetFactory.duplicateFrame(context, frameId),
      ...(dependencies.textMeasurer === undefined ? {} : { textMeasurer: dependencies.textMeasurer }),
    });

    return [
      ...NoSvgDocumentToolRegistry.createDocumentTools(svgHandlers),
      ...FrameManagementToolRegistry.createFrameTools({
        ...FrameQueryToolFactory.create(frameDependencies),
        ...FrameLifecycleToolFactory.create(frameDependencies),
        ...FrameGeometryToolFactory.create(frameDependencies),
        ...PackToolFactory.create(frameDependencies),
      }),
      ...SortingLayerToolFactory.create(frameDependencies),
      ...ProjectResourceToolFactory.create(dependencies.resources, dependencies.advertiseReferences, dependencies.projectFiles?.magnifier ?? null),
      ...(dependencies.projectFiles === undefined ? [] : ProjectFileToolFactory.create(dependencies.projectFiles, AgentToolSetFactory.frameRouting(context, scope))),
      ...(experiments?.tools({ kind: "scoped", dependencies }) ?? []),
    ];
  }

  static frameRouting(context: ScopedAgentRunContext, scope: AgentRunScope): Pick<ImageSourcePlacerDependencies, "frame" | "noteFrameCommit">
  {
    return ScopedFrameRouting.frames(context, scope);
  }

  private static duplicateFrame(context: ScopedAgentRunContext, frameId: string): { readonly frameId: string; readonly name: string }
  {
    const coordinator = context.coordinator();

    if (coordinator === null) {
      throw new Error("no project is open");
    }

    const outcome = FrameCrudService.duplicateFrame(coordinator, frameId as FrameId);

    return { frameId: outcome.frameId as string, name: outcome.frame?.name ?? outcome.frameId as string };
  }

  static livePackFrameIds(context: ScopedAgentRunContext, scope: AgentRunScope): ReadonlySet<string>
  {
    return ScopedFrameRouting.packFrameIds(context, scope);
  }

  static targetRevision(context: ScopedAgentRunContext, scope: AgentRunScope, input: Readonly<Record<string, unknown>>): number
  {
    const packFrameIds = AgentToolSetFactory.livePackFrameIds(context, scope);
    const destination = input["targetFrameId"];

    if (typeof destination === "string" && packFrameIds.has(destination)) {
      return context.engineFor(destination)?.revision ?? 0;
    }

    const explicit = input["frameId"];

    const target = FrameTargetResolver.resolve({
      scope,
      packFrameIds,
      ...(typeof explicit === "string" ? { explicitFrameId: explicit } : {}),
    });

    return target.ok ? context.engineFor(target.frameId)?.revision ?? 0 : 0;
  }
}
