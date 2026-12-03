import type { SystemMessage, Tool } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { PiConversationSystemPlanner } from "@/Application/Agents/Pi/Models/PiConversationSystemPlanner";

const TOOL = { name: "get_song", description: "Reads the song", parameters: { type: "object", properties: {} } } as unknown as Tool;
const SECTIONS = { "nodaw-instructions": "Be brief", "project-instructions": "# Project instructions\nMusic only" };

describe("PiConversationSystemPlanner", () => {
  it("opens a conversation with every instruction section and tool", () => {
    const plan = PiConversationSystemPlanner.plan({ stored: { leading: null, updates: [] }, sections: SECTIONS, tools: [TOOL], now: 5 });

    expect(plan).toEqual({ leading: { role: "system", content: "", sections: SECTIONS, toolsAdded: [TOOL], timestamp: 5 }, opens: true, update: null });
  });

  it("sends the opening message unchanged and appends only the sections that changed since, a removed one as null", () => {
    const leading = PiConversationSystemPlanner.plan({ stored: { leading: null, updates: [] }, sections: SECTIONS, tools: [TOOL], now: 1 }).leading;
    const skills: SystemMessage = { role: "system", content: "", sections: { skills: "# Skills\n- compose" }, timestamp: 2 };
    const sections = { "nodaw-instructions": "Be brief", skills: "# Skills\n- compose", "asking-the-user": "# Asking the user" };
    const plan = PiConversationSystemPlanner.plan({ stored: { leading, updates: [skills] }, sections, tools: [TOOL], now: 3 });

    expect(plan.leading).toBe(leading);
    expect(plan.opens).toBe(false);
    expect(plan.update).toEqual({ role: "system", content: "", sections: { "asking-the-user": "# Asking the user", "project-instructions": null }, timestamp: 3 });
    expect(PiConversationSystemPlanner.plan({ stored: { leading, updates: [skills] }, sections: { ...SECTIONS, skills: "# Skills\n- compose" }, tools: [TOOL], now: 4 }).update).toBeNull();
  });
});
