import { describe, expect, it } from "vitest";

import { ChatToolCatalog } from "@/Application/Chat/Messages/ChatToolCatalog";

describe("ChatToolCatalog", () => {
  it("distinguishes read and mutation tools", () => {
    expect(ChatToolCatalog.kindFor("get_layer_tree")).toBe("read");
    expect(ChatToolCatalog.kindFor("render_layer")).toBe("read");
    expect(ChatToolCatalog.kindFor("replace_layer")).toBe("mutation");
    expect(ChatToolCatalog.kindFor("set_layer_parameter")).toBe("mutation");
    expect(ChatToolCatalog.kindFor("unknown_future_tool")).toBe("read");
  });
});
