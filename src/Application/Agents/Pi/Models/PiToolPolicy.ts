import type { BeforeToolCallContext, BeforeToolCallResult } from "@earendil-works/pi-agent-core";

import { AgentToolAllowlist } from "../../Tools/AgentToolAllowlist";

// Defense in depth: an unknown, dynamic or malformed tool call must never reach a native capability.
export class PiToolPolicy
{
  static assertAllowed(toolNames: readonly string[]): void
  {
    AgentToolAllowlist.assertNoForbidden(toolNames);
  }

  static createBeforeToolCall(allowed: ReadonlySet<string>): (context: BeforeToolCallContext) => Promise<BeforeToolCallResult | undefined>
  {
    return (context: BeforeToolCallContext) => {
      if (!allowed.has(context.toolCall.name)) {
        return Promise.resolve({
          block: true,
          reason: `tool '${context.toolCall.name}' is not available`,
        });
      }

      return Promise.resolve(undefined);
    };
  }
}
