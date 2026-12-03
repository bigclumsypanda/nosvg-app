import { describe, expect, it } from "vitest";

import { ChatToolRowCodec } from "@/Application/Chat/Persistence/ChatToolRowCodec";

describe("ChatToolRowCodec", () => {
  it("keeps the project files a tool card shows and drops malformed ones", () => {
    const row = ChatToolRowCodec.parse(
      JSON.stringify({
        toolCallId: "call-1",
        toolName: "mcp_imagegen_view_image",
        kind: "read",
        status: "succeeded",
        summary: "fox",
        files: [{ id: "f0123456789ab", name: "fox.png", mediaType: "image/png" }, { id: "../etc", name: "x", mediaType: "image/png" }, "junk"],
      }),
      null,
    );

    expect(row === null ? null : ChatToolRowCodec.toActivity(row).files).toEqual([{ id: "f0123456789ab", name: "fox.png", mediaType: "image/png" }]);
  });
});
