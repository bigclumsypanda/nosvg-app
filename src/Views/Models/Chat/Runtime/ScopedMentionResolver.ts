import type { AgentProjectReferences } from "@/Application/Agents/Interfaces/AgentProjectReferences";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { FILE_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/FileMentionConfig";
import type { MentionableFile } from "@/Application/Chat/Mentions/Interfaces/MentionableFile";
import type { MentionableLayer } from "@/Application/Chat/Mentions/Interfaces/MentionableLayer";
import type { MentionableReference } from "@/Application/Chat/Mentions/Interfaces/MentionableReference";
import { FileMentionProvider } from "@/Application/Chat/Mentions/Models/FileMentionProvider";
import { FrameMentionProvider } from "@/Application/Chat/Mentions/Models/FrameMentionProvider";
import { LayerMentionProvider } from "@/Application/Chat/Mentions/Models/LayerMentionProvider";
import { MentionableLayerProjector } from "@/Application/Chat/Mentions/Models/MentionableLayerProjector";
import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";
import { MentionProviderRegistry } from "@/Application/Chat/Mentions/Models/MentionProviderRegistry";
import { MentionTargetId } from "@/Application/Chat/Mentions/Models/MentionTargetId";
import { ReferenceMentionProvider } from "@/Application/Chat/Mentions/Models/ReferenceMentionProvider";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import type { ResolvedRunMentions } from "../Interfaces/ResolvedRunMentions";

export class ScopedMentionResolver
{
  static resolve(prompt: string, context: ScopedAgentRunContext, references: AgentProjectReferences | null = null): ResolvedRunMentions
  {
    const frameProvider = new FrameMentionProvider(context.frames.map((frame) => ({
      id: frame.id,
      packId: frame.packId,
      name: frame.name,
      width: frame.width,
      height: frame.height,
    })));

    const layerProvider = new LayerMentionProvider(ScopedMentionResolver.layers(context));
    const referenceProvider = new ReferenceMentionProvider(ScopedMentionResolver.references(context.projectId, references));
    const fileProvider = new FileMentionProvider(ScopedMentionResolver.files(context));
    const registry = new MentionProviderRegistry([frameProvider, layerProvider, referenceProvider, fileProvider]);
    const mentionContext = { projectId: context.projectId, packId: context.packId };
    const seen = new Set<string>();
    const mentionedFrames = new Set<string>();
    const mentionedLayers: ResolvedRunMentions["mentionedLayers"][number][] = [];
    const mentionedReferences: ResolvedRunMentions["mentionedReferences"][number][] = [];
    const mentionedFiles: ResolvedRunMentions["mentionedFiles"][number][] = [];
    const rejected: string[] = [];

    for (const directive of MentionDirectiveCodec.parseMany(prompt)) {
      if (!registry.supports(directive.type)) {
        continue;
      }

      const key = `${directive.type}:${directive.id}`;

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      const resolution = registry.resolve(directive.type, directive.id, mentionContext);

      if (resolution === null || !resolution.inScope) {
        rejected.push(directive.id);

        continue;
      }

      if (directive.type === "frame") {
        mentionedFrames.add(directive.id);
      } else if (directive.type === "layer") {
        const target = MentionTargetId.parseLayer(directive.id);

        if (target !== null) {
          mentionedFrames.add(target.frameId);
          mentionedLayers.push({ frameId: target.frameId, layerId: target.layerId, label: resolution.item.label });
        }
      } else if (directive.type === FILE_MENTION_TYPE) {
        mentionedFiles.push({ id: directive.id, name: resolution.item.label, kind: resolution.item.description ?? "document" });
      } else if (directive.type === "reference") {
        mentionedReferences.push({
          id: directive.id,
          name: resolution.item.label,
          ...(resolution.item.description === undefined ? {} : { description: resolution.item.description }),
        });
      }
    }

    return { mentionedFrameIds: [...mentionedFrames], mentionedLayers, mentionedReferences, mentionedFiles, rejectedIds: rejected };
  }

  private static files(context: ScopedAgentRunContext): readonly MentionableFile[]
  {
    const files = context.coordinator()?.state.files ?? [];

    return files.map((file) => ({ id: file.id, projectId: context.projectId, name: file.name, kind: WorkspaceFiles.typeOf(file)?.kind ?? "document" }));
  }

  private static layers(context: ScopedAgentRunContext): readonly MentionableLayer[]
  {
    const layers: MentionableLayer[] = [];

    for (const frame of context.frames) {
      const state = context.engineFor(frame.id)?.treeState();

      if (state !== undefined) {
        layers.push(...MentionableLayerProjector.project(frame, state.artwork, state.manifest));
      }
    }

    return layers;
  }

  private static references(projectId: string, references: AgentProjectReferences | null): readonly MentionableReference[]
  {
    if (references === null || !references.isEnabled()) {
      return [];
    }

    return references.list({ limit: 100 }).items.map((reference) => ({
      id: reference.id,
      projectId,
      name: reference.name,
      description: reference.description,
      width: reference.width,
      height: reference.height,
    }));
  }
}
