import type { NoSvgAgentEvent } from "../../Types/NoSvgAgentEvent";
import { AGENT_FOCUS_ARTWORK_TOOL_SET, AGENT_FOCUS_CREATING_TOOL_SET, AGENT_FOCUS_FRAME_TOOL_SET, AGENT_FOCUS_MAX_PENDING_CALLS, AGENT_FOCUS_READ_TOOL_SET } from "../Config/AgentFocusToolConfig";
import type { AgentFocusPendingCall } from "../Interfaces/AgentFocusPendingCall";
import type { AgentFocusSignal } from "../Interfaces/AgentFocusSignal";
import type { AgentToolRequestedEvent, AgentToolResultEvent } from "../Types/AgentToolEvent";
import { AgentToolPayload } from "./AgentToolPayload";

export class AgentFocusTracker
{
  private readonly pending = new Map<string, AgentFocusPendingCall>();
  private readonly defaultFrameId: () => string | null;

  constructor(defaultFrameId: () => string | null)
  {
    this.defaultFrameId = defaultFrameId;
  }

  track(event: NoSvgAgentEvent): AgentFocusSignal | null
  {
    switch (event.type) {
      case "tool-requested":
        return this.onRequested(event);

      case "tool-result":
        return this.onResult(event);

      case "tool-validation-failed":
        this.pending.delete(event.toolCallId);

        return null;

      default:
        return null;
    }
  }

  private onRequested(event: AgentToolRequestedEvent): AgentFocusSignal | null
  {
    if (!AgentFocusTracker.isFollowed(event.toolName)) {
      return null;
    }

    const input = AgentToolPayload.parse(event.input);
    const isFrameTool = AGENT_FOCUS_FRAME_TOOL_SET.has(event.toolName);
    const frameId = input.string("frameId") ?? (isFrameTool ? null : this.defaultFrameId());
    const layerIds = input.layerIds();

    this.remember(event.toolCallId, { frameId, layerIds });

    if (AGENT_FOCUS_READ_TOOL_SET.has(event.toolName) || frameId === null) {
      return null;
    }

    const base = { toolCallId: event.toolCallId, toolName: event.toolName, phase: "intent" as const, frameId };

    if (!AGENT_FOCUS_CREATING_TOOL_SET.has(event.toolName)) {
      return { ...base, layerIds, revealsArtwork: AGENT_FOCUS_ARTWORK_TOOL_SET.has(event.toolName) };
    }

    const parentId = input.string("parentId");

    return parentId === null ? null : { ...base, layerIds: [parentId], revealsArtwork: false };
  }

  private onResult(event: AgentToolResultEvent): AgentFocusSignal | null
  {
    const requested = this.pending.get(event.toolCallId);
    this.pending.delete(event.toolCallId);

    const succeeded = event.category === "read" || event.category === "mutation";

    if (requested === undefined || !succeeded) {
      return null;
    }

    const output = AgentToolPayload.parse(event.output);
    const frameId = output.string("frameId") ?? requested.frameId;

    if (frameId === null) {
      return null;
    }

    const base = { toolCallId: event.toolCallId, toolName: event.toolName, frameId };

    if (event.category === "read") {
      return { ...base, phase: "read", layerIds: requested.layerIds, revealsArtwork: false };
    }

    const affectedIds = output.strings("affectedIds");

    return {
      ...base,
      phase: "commit",
      layerIds: affectedIds.length > 0 ? affectedIds : requested.layerIds,
      revealsArtwork: AGENT_FOCUS_ARTWORK_TOOL_SET.has(event.toolName),
    };
  }

  private remember(toolCallId: string, call: AgentFocusPendingCall): void
  {
    this.pending.set(toolCallId, call);

    while (this.pending.size > AGENT_FOCUS_MAX_PENDING_CALLS) {
      const oldest = this.pending.keys().next();

      if (oldest.done === true) {
        return;
      }

      this.pending.delete(oldest.value);
    }
  }

  private static isFollowed(toolName: string): boolean
  {
    return AGENT_FOCUS_READ_TOOL_SET.has(toolName) || AGENT_FOCUS_ARTWORK_TOOL_SET.has(toolName) || AGENT_FOCUS_FRAME_TOOL_SET.has(toolName);
  }
}
