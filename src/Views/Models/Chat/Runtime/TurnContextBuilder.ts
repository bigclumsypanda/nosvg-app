import { TURN_CONTEXT_CLOSE, TURN_CONTEXT_OPEN } from "@/Application/Agents/Config/AgentInstructions";
import { TURN_CONTEXT_LIMITS } from "@/Application/Agents/Config/TurnContextLimits";
import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { ScopedAgentRunFrame } from "@/Application/Agents/Interfaces/ScopedAgentRunFrame";
import { FrameTargetResolver } from "@/Application/Agents/Models/FrameTargetResolver";
import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { ResolvedRunMentions } from "../Interfaces/ResolvedRunMentions";

export class TurnContextBuilder
{
  static scoped(input: {
    readonly context: ScopedAgentRunContext;
    readonly scope: AgentRunScope;
    readonly mentions: ResolvedRunMentions;
    readonly selectionIds: readonly string[];
    readonly referencesAvailable?: boolean;
    readonly unattachedFiles?: readonly string[];
  }): string
  {
    const { context, scope, mentions } = input;
    const frameIds = new Set(context.frames.map((frame) => frame.id));
    const defaultFrameId = FrameTargetResolver.defaultFrameId(scope, frameIds);
    const listed = context.frames.slice(0, TURN_CONTEXT_LIMITS.maxFrames);

    const lines = [
      `Pack: ${context.packName}`,
      TurnContextBuilder.sortingLayersLine(context.coordinator()?.state.sortingLayers),
      TurnContextBuilder.defaultFrameLine(context.frames, defaultFrameId),
      "Frames:",
    ];

    for (const frame of listed) {
      lines.push(TurnContextBuilder.frameLine(frame, context.engineFor(frame.id)));
    }

    if (context.frames.length > listed.length) {
      lines.push(`- ... ${context.frames.length - listed.length} more frames (call list_frames)`);
    }

    if (mentions.rejectedIds.length > 0) {
      lines.push(`Ignored mentions (not in this pack): ${mentions.rejectedIds.join(", ")}`);
    }

    if (mentions.mentionedLayers.length > 0) {
      lines.push("Mentioned layers:");

      for (const layer of mentions.mentionedLayers) {
        lines.push(`- ${layer.label} | frameId ${layer.frameId} | layerId ${layer.layerId}`);
      }
    }

    lines.push(...TurnContextBuilder.fileLines(mentions.mentionedFiles));

    if (input.unattachedFiles !== undefined && input.unattachedFiles.length > 0) {
      lines.push(`Mentioned pictures not attached to this turn (call read_project_file): ${input.unattachedFiles.join(", ")}`);
    }

    if (mentions.mentionedReferences.length > 0) {
      lines.push(input.referencesAvailable ? "Mentioned references:" : "Mentioned references (reference tools unavailable in this chat):");

      for (const reference of mentions.mentionedReferences) {
        const description = reference.description === undefined ? "" : ` | ${reference.description}`;
        lines.push(`- ${reference.name} | referenceId ${reference.id} | get_reference name ${JSON.stringify(reference.name)}${description}`);
      }
    }

    lines.push(TurnContextBuilder.selectionLine(input.selectionIds));

    return TurnContextBuilder.wrap(lines);
  }

  private static fileLines(mentioned: ResolvedRunMentions["mentionedFiles"]): string[]
  {
    if (mentioned.length === 0) {
      return [];
    }

    return ["Mentioned files:", ...mentioned.map((file) => `- ${file.name} | fileId ${file.id} | ${file.kind}`)];
  }

  static standalone(engine: TransactionEngine, selectionIds: readonly string[]): string
  {
    const canvas = engine.manifest.canvas;

    const lines = [
      `Canvas: ${canvas.width}x${canvas.height}, revision ${engine.revision}`,
      `Layers: ${TurnContextBuilder.layerList(engine.manifest)}`,
      TurnContextBuilder.selectionLine(selectionIds),
    ];

    return TurnContextBuilder.wrap(lines);
  }

  static attach(block: string, prompt: string): string
  {
    return `${block}\n\n${prompt}`;
  }

  private static wrap(lines: readonly string[]): string
  {
    return [TURN_CONTEXT_OPEN, ...lines, TURN_CONTEXT_CLOSE].join("\n");
  }

  private static sortingLayersLine(sortingLayers: readonly SortingLayer[] | undefined): string
  {
    const listed = SortingLayerCatalog.normalize(sortingLayers).map((layer) => `${layer.name} (${layer.id})`);

    return `Sorting layers (back to front): ${listed.join(", ")}`;
  }

  private static defaultFrameLine(frames: readonly ScopedAgentRunFrame[], defaultFrameId: string | null): string
  {
    const frame = frames.find((candidate) => candidate.id === defaultFrameId);

    if (frame === undefined) {
      return "Default frame: none - pass frameId to SVG tools.";
    }

    return `Default frame: ${frame.name} (${frame.id}) - frameId may be omitted.`;
  }

  private static frameLine(frame: ScopedAgentRunFrame, engine: TransactionEngine | null): string
  {
    if (engine === null) {
      return `- ${frame.name} | id ${frame.id} | ${frame.width}x${frame.height} | ${frame.layerCount} layers`;
    }

    return `- ${frame.name} | id ${frame.id} | ${frame.width}x${frame.height} | revision ${engine.revision} | layers: ${TurnContextBuilder.layerList(engine.manifest)}`;
  }

  private static layerList(manifest: NoSvgManifest): string
  {
    const entries = Object.entries(manifest.layers).filter(([id]) => id !== BASE_LAYER_ID);

    if (entries.length === 0) {
      return "none (empty)";
    }

    const shown = entries.slice(0, TURN_CONTEXT_LIMITS.maxLayerNames).map(([id, layer]) => {
      const params = (layer.params ?? []).map((param) => param.id);
      const sorting = TurnContextBuilder.sortingDetail(layer);
      const withSorting = sorting === null ? id : `${id}, ${sorting}`;
      const details = params.length === 0 ? withSorting : `${withSorting}, params ${params.join(" ")}`;

      return `${layer.name} (${details})`;
    });

    const hidden = entries.length - shown.length;

    return hidden > 0 ? `${shown.join("; ")}; +${hidden} more (get_layer_tree)` : shown.join("; ");
  }

  private static sortingDetail(layer: LayerMetadata): string | null
  {
    if (layer.sortingLayer === undefined && layer.sortingOrder === undefined) {
      return null;
    }

    return ["sorting", layer.sortingLayer ?? "(inherited)", ...(layer.sortingOrder === undefined ? [] : [String(layer.sortingOrder)])].join(" ");
  }

  private static selectionLine(selectionIds: readonly string[]): string
  {
    if (selectionIds.length === 0) {
      return "Selected layers: none";
    }

    return `Selected layers: ${selectionIds.slice(0, TURN_CONTEXT_LIMITS.maxSelectionIds).join(", ")}`;
  }
}
