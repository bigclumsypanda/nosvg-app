import { describe, expect, it } from "vitest";

import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { McpNativeFetch } from "@/Infrastructure/Mcp/Models/McpNativeFetch";

describe("McpNativeFetch", () => {
  it("sends each MCP request natively, pinned to its own origin", async () => {
    const policies: ProviderDestinationPolicy[] = [];
    const urls: string[] = [];

    const http: ProviderHttpPort = {
      createFetch: (policy) => {
        policies.push(policy);

        return (input) => {
          urls.push(new Request(input).url);

          return Promise.resolve(new Response("{}"));
        };
      },
    };

    const fetch = McpNativeFetch.create(http);

    await fetch("http://localhost:5005/mcp", { method: "POST" });
    await fetch(new URL("https://mcp.example.com/v1/mcp?session=1"));

    expect(urls).toEqual(["http://localhost:5005/mcp", "https://mcp.example.com/v1/mcp?session=1"]);
    expect(policies).toEqual([{ allowedOrigins: [], allowLocalInference: true }, { allowedOrigins: ["https://mcp.example.com"], allowLocalInference: false }]);
  });
});
