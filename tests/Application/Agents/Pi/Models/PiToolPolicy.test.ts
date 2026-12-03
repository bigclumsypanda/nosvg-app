import type { BeforeToolCallContext } from "@earendil-works/pi-agent-core";
import { describe, expect, it } from "vitest";

import { PiToolPolicy } from "@/Application/Agents/Pi/Models/PiToolPolicy";

function context(toolName: string): BeforeToolCallContext
{
  return { toolCall: { name: toolName } } as unknown as BeforeToolCallContext;
}

describe("PiToolPolicy", () => {
  it("accepts the NoSVG document tool names", () => {
    expect(() => PiToolPolicy.assertAllowed(["get_layer", "create_layer"])).not.toThrow();
  });

  it("rejects filesystem, shell and unknown host tools", () => {
    for (const name of ["read_file", "write_file", "bash", "shell_exec", "fs_read", "grep", "ls", "mystery_tool"]) {
      expect(() => PiToolPolicy.assertAllowed([name])).toThrow();
    }
  });

  it("blocks a tool call that is not in the allowed set and allows registered ones", async () => {
    const beforeToolCall = PiToolPolicy.createBeforeToolCall(new Set(["get_layer"]));

    expect(await beforeToolCall(context("get_layer"))).toBeUndefined();
    expect(await beforeToolCall(context("bash"))).toMatchObject({ block: true });
  });
});
