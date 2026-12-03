import type { AgentFocusSignal } from "@/Application/Agents/Focus/Interfaces/AgentFocusSignal";
import type { AgentFocusSource } from "@/Application/Agents/Focus/Types/AgentFocusSource";

import { AGENT_FOLLOW_CONFIG } from "../Config/AgentFollowConfig";
import type { AgentCameraTarget } from "../Interfaces/AgentCameraTarget";
import type { AgentFollowAction } from "../Interfaces/AgentFollowAction";
import type { AgentFollowDirectorContext } from "../Interfaces/AgentFollowDirectorContext";
import type { AgentCanvasCueBus } from "./AgentCanvasCueBus";

export class AgentFollowDirector
{
  private readonly bus: AgentCanvasCueBus;
  private readonly context: AgentFollowDirectorContext;
  private readonly actions = new Map<string, AgentFollowAction>();
  private frameHoldUntil = 0;

  constructor(bus: AgentCanvasCueBus, context: AgentFollowDirectorContext)
  {
    this.bus = bus;
    this.context = context;
  }

  follow(signal: AgentFocusSignal, source: AgentFocusSource): void
  {
    const mode = this.context.mode();

    if (mode === "off" || !this.accepts(source)) {
      return;
    }

    const animated = mode === "animated";
    const now = this.context.now?.() ?? performance.now();

    this.record(signal, now);
    this.bus.publish({ kind: "camera", targets: this.cameraTargets(now), animated });
    this.context.onFrameFollowed(signal.frameId);

    const isChange = signal.phase === "intent" || signal.phase === "commit";

    if (!animated || !isChange || !signal.revealsArtwork) {
      return;
    }

    this.bus.publish({ kind: "reveal", phase: signal.phase === "intent" ? "intent" : "commit", toolCallId: signal.toolCallId, frameId: signal.frameId, layerIds: signal.layerIds });
  }

  private accepts(source: AgentFocusSource): boolean
  {
    if (this.context.mcpModeActive()) {
      return source.kind === "mcp";
    }

    if (source.kind !== "chat") {
      return false;
    }

    const activeChatId = this.context.activeChatId();

    return activeChatId === null || activeChatId === source.chatId;
  }

  private record(signal: AgentFocusSignal, now: number): void
  {
    for (const [toolCallId, action] of this.actions) {
      if (now - action.at > AGENT_FOLLOW_CONFIG.burstWindowMs) {
        this.actions.delete(toolCallId);
      }
    }

    this.actions.set(signal.toolCallId, { frameId: signal.frameId, layerIds: signal.layerIds, at: now });
  }

  private cameraTargets(now: number): readonly AgentCameraTarget[]
  {
    const actions = [...this.actions.values()];
    const isCrowded = actions.length > AGENT_FOLLOW_CONFIG.maxLayerActions;

    if (isCrowded || now < this.frameHoldUntil) {
      this.frameHoldUntil = now + AGENT_FOLLOW_CONFIG.burstWindowMs;

      return [...new Set(actions.map((action) => action.frameId))].map((frameId) => ({ frameId, layerIds: [] }));
    }

    return AgentFollowDirector.mergeByFrame(actions);
  }

  private static mergeByFrame(actions: readonly AgentFollowAction[]): readonly AgentCameraTarget[]
  {
    const byFrame = new Map<string, string[] | null>();

    for (const action of actions) {
      const current = byFrame.get(action.frameId);

      if (current === null || action.layerIds.length === 0) {
        byFrame.set(action.frameId, null);
        continue;
      }

      byFrame.set(action.frameId, [...(current ?? []), ...action.layerIds]);
    }

    return [...byFrame].map(([frameId, layerIds]) => ({ frameId, layerIds: layerIds === null ? [] : [...new Set(layerIds)] }));
  }
}
