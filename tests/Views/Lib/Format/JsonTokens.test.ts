import { describe, expect, it } from "vitest";

import { JsonTokens } from "@/Views/Lib/Format/JsonTokens";

describe("JsonTokens", () => {
  it("tells keys from values and gives the text back whole", () => {
    const text = JSON.stringify({ mcpServers: { nosvg: { url: "http://127.0.0.1:7430/mcp", args: ["-y", 1, true] } } }, null, 2);
    const tokens = JsonTokens.of(text);

    expect(tokens.map((token) => token.text).join("")).toBe(text);
    expect(tokens.filter((token) => token.kind === "key").map((token) => token.text)).toEqual(['"mcpServers"', '"nosvg"', '"url"', '"args"']);
    expect(tokens.filter((token) => token.kind === "string").map((token) => token.text)).toEqual(['"http://127.0.0.1:7430/mcp"', '"-y"']);
    expect(tokens.filter((token) => token.kind === "literal").map((token) => token.text)).toEqual(["1", "true"]);
  });
});
