import { getCurrentSystemMessage, toToolDeclaration } from "@earendil-works/pi-ai";
import type { SystemMessage, Tool } from "@earendil-works/pi-ai";

import type { PiConversationSystem } from "../Interfaces/PiConversationSystem";
import type { PiConversationSystemInput } from "../Interfaces/PiConversationSystemInput";

export class PiConversationSystemPlanner
{
  static plan(input: PiConversationSystemInput): PiConversationSystem
  {
    const leading = input.stored.leading;

    if (leading === null) {
      return { leading: PiConversationSystemPlanner.opening(input.sections, input.tools, input.now), opens: true, update: null };
    }

    const current = getCurrentSystemMessage([leading, ...input.stored.updates])?.sections ?? {};
    const changed = PiConversationSystemPlanner.changedSections(current, input.sections);

    return {
      leading,
      opens: false,
      update: Object.keys(changed).length === 0 ? null : { role: "system", content: "", sections: changed, timestamp: input.now },
    };
  }

  private static opening(sections: Readonly<Record<string, string>>, tools: readonly Tool[], now: number): SystemMessage
  {
    return {
      role: "system",
      content: "",
      sections: { ...sections },
      ...(tools.length === 0 ? {} : { toolsAdded: tools.map((tool) => toToolDeclaration(tool)) }),
      timestamp: now,
    };
  }

  private static changedSections(current: Readonly<Record<string, string | null>>, next: Readonly<Record<string, string>>): Record<string, string | null>
  {
    const changed: Record<string, string | null> = {};

    for (const [name, text] of Object.entries(next)) {
      if (current[name] !== text) {
        changed[name] = text;
      }
    }

    for (const name of Object.keys(current)) {
      if (!(name in next)) {
        changed[name] = null;
      }
    }

    return changed;
  }
}
