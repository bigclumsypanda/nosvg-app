import type { AgentTool } from "@earendil-works/pi-agent-core";
import { createModels, createProvider } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { describe, expect, it } from "vitest";

import { PiAgentEngineFactory } from "@/Application/Agents/Pi/Models/PiAgentEngineFactory";
import type { McpClientHandlers, McpClientPort } from "@/Application/Mcp/Interfaces/McpClientPort";
import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";
import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";
import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";
import { McpToolAdapter } from "@/Application/Mcp/Models/McpToolAdapter";
import { McpToolCatalog } from "@/Application/Mcp/Models/McpToolCatalog";
import { SdkMcpClientFactory } from "@/Infrastructure/Mcp/Models/SdkMcpClientFactory";

const LIVE_URL = process.env["NOSVG_MCP_LIVE_URL"];
const LIVE_TOKEN = process.env["NOSVG_MCP_LIVE_TOKEN"];
const LOCAL_URL = process.env["NOSVG_PI_SMOKE_LOCAL_URL"];
const LOCAL_MODEL = process.env["NOSVG_PI_SMOKE_LOCAL_MODEL"] ?? "llama3.1";

const handlers: McpClientHandlers = {
  onToolsChanged: () => undefined,
  onError: () => undefined,
  onClosed: () => undefined,
};

const READ_TOOL_PREFERENCE = ["status.list", "status_list", "project.get", "project_get", "task.list", "task_list"];

function pickReadTool(tools: readonly McpToolDescriptor[]): McpToolDescriptor | undefined
{
  for (const candidate of READ_TOOL_PREFERENCE) {
    const tool = tools.find((entry) => entry.name === candidate);

    if (tool === undefined) {
      continue;
    }

    const required = tool.inputSchema["required"];

    if (required === undefined || (Array.isArray(required) && required.length === 0)) {
      return tool;
    }
  }

  return undefined;
}

async function connectLive(): Promise<McpClientPort>
{
  if (LIVE_URL === undefined) {
    throw new Error("NOSVG_MCP_LIVE_URL is not configured");
  }

  const config: McpServerConfig = {
    id: "live",
    stableKey: "live",
    displayName: "Live MCP",
    url: LIVE_URL,
    transportPolicy: "legacy-sse-fallback",
    authMode: LIVE_TOKEN === undefined ? "none" : "bearer",
    secretRef: LIVE_TOKEN === undefined ? null : "live",
    timeoutMs: 30_000,
    allowedTools: null,
    deniedTools: [],
  };

  return new SdkMcpClientFactory().connect({ config, authToken: LIVE_TOKEN ?? null }, handlers);
}

function toBindings(client: McpClientPort, tools: readonly McpToolDescriptor[]): readonly McpToolBinding[]
{
  const selection = McpToolCatalog.select({
    serverId: "live",
    stableKey: "live",
    displayName: "Live MCP",
    allowedTools: null,
    deniedTools: [],
    tools,
    usedNames: new Set(),
  });

  return selection.registrations.map((registration) => ({
    modelName: registration.modelName,
    serverId: "live",
    serverDisplayName: "Live MCP",
    toolName: registration.tool.name,
    description: registration.tool.description,
    inputSchema: registration.tool.inputSchema,
    readOnly: registration.tool.readOnly,
    call: (args, signal) => client.callTool({ name: registration.tool.name, args, signal }),
  }));
}

describe.skipIf(LIVE_URL === undefined)("remote MCP live server", () => {
  it("connects, handshakes and lists namespaced tools", async () => {
    const client = await connectLive();

    try {
      const tools = await client.listTools();

      expect(tools.length).toBeGreaterThan(0);

      const selection = McpToolCatalog.select({
        serverId: "live",
        stableKey: "live",
        displayName: "Live MCP",
        allowedTools: null,
        deniedTools: [],
        tools,
        usedNames: new Set(),
      });

      expect(selection.registrations.length).toBeGreaterThan(0);
      expect(selection.registrations.every((entry) => entry.modelName.startsWith("mcp_live_"))).toBe(true);
    } finally {
      await client.close();
    }
  }, 60_000);

  it("calls a read-only tool and normalizes the result", async () => {
    const client = await connectLive();

    try {
      const tools = await client.listTools();
      const readTool = pickReadTool(tools);

      if (readTool === undefined) {
        return;
      }

      const result = await client.callTool({ name: readTool.name, args: {} });

      expect(result.isError).toBe(false);
      expect(result.content.length).toBeGreaterThan(0);
    } finally {
      await client.close();
    }
  }, 60_000);
});

describe.skipIf(LIVE_URL === undefined || LOCAL_URL === undefined)("Pi agent + remote MCP tools (local model)", () => {
  it("lets the model call a remote MCP tool inside the agent loop", async () => {
    if (LIVE_URL === undefined || LOCAL_URL === undefined) {
      return;
    }

    const client = await connectLive();

    try {
      const tools = await client.listTools();
      const readTool = pickReadTool(tools);

      if (readTool === undefined) {
        return;
      }

      const bindings = toBindings(client, tools);
      const agentTools: readonly AgentTool[] = McpToolAdapter.toAgentTools(bindings);
      const models = createModels();

      models.setProvider(createProvider({
        id: "local-mcp-smoke",
        name: "Local MCP smoke",
        baseUrl: LOCAL_URL,
        auth: { apiKey: { name: "Local key", resolve: () => Promise.resolve({ auth: { apiKey: "unused" }, source: "smoke" }) } },
        models: [{
          id: LOCAL_MODEL,
          name: LOCAL_MODEL,
          api: "openai-completions",
          provider: "local-mcp-smoke",
          baseUrl: LOCAL_URL,
          reasoning: false,
          input: ["text"],
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 128_000,
          maxTokens: 512,
        }],
        api: openAICompletionsApi(),
      }));

      const model = models.getModel("local-mcp-smoke", LOCAL_MODEL);

      if (model === undefined) {
        throw new Error("local smoke model was not registered");
      }

      const engine = PiAgentEngineFactory.create({
        streamFn: models.streamSimple.bind(models),
        allowedToolNames: new Set(agentTools.map((tool) => tool.name)),
        maxSteps: 4,
      });

      const events = [];

      for await (
        const event of engine.run({
          systemPrompt: "Call the requested tool exactly once with no arguments, then state the result in one short sentence. Do not explain your reasoning.",
          history: [],
          prompt: `Call the tool "${readTool.name}" with no arguments, then summarize the result.`,
          images: [],
          model,
          thinkingLevel: "off",
          tools: agentTools,
          sessionId: "live-mcp-smoke",
          maxSteps: 4,
        })
      ) {
        events.push(event);
      }

      const toolEnds = events.filter((event) => event.type === "tool-end");

      expect(toolEnds.length).toBeGreaterThan(0);
      expect(toolEnds.every((event) => event.type !== "tool-end" || event.isError === false)).toBe(true);
      expect(events.at(-1)?.type).toBe("completed");
    } finally {
      await client.close();
    }
  }, 300_000);
});
