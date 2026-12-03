import { AgentFocusTracker } from "@/Application/Agents/Focus/Models/AgentFocusTracker";
import type { AgentFocusListener } from "@/Application/Agents/Focus/Types/AgentFocusListener";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { McpServerCallContext } from "@/Application/McpServer/Interfaces/McpServerCallContext";

import type { McpServerActivityLog } from "./McpServerActivityLog";

export class McpServerCallFollower
{
  private readonly focus = new AgentFocusTracker(() => null);
  private readonly log: McpServerActivityLog;
  private readonly onAgentFocus: AgentFocusListener;
  private readonly following: () => boolean;

  constructor(log: McpServerActivityLog, onAgentFocus: AgentFocusListener, following: () => boolean)
  {
    this.log = log;
    this.onAgentFocus = onAgentFocus;
    this.following = following;
  }

  record(event: NoSvgAgentEvent, call: McpServerCallContext): void
  {
    this.log.record(event, call);
    const signal = this.focus.track(event);

    if (!this.following() || signal === null) {
      return;
    }

    try {
      this.onAgentFocus(signal, { kind: "mcp" });
    } catch {
    }
  }
}
