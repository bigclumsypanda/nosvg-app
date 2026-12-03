import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { NoSvgToolResultCategory } from "@/Application/Agents/Types/NoSvgToolResultCategory";
import { MCP_MAX_RESULT_BYTES } from "@/Application/Mcp/Config/McpConfig";
import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import { McpContentConverter } from "@/Application/Mcp/Models/McpContentConverter";
import { McpErrorSanitizer } from "@/Application/Mcp/Models/McpErrorSanitizer";

import { MCP_SERVER_AGENT_ID } from "../Config/McpServerConfig";
import { MCP_SERVER_GATEWAY, MCP_SERVER_GATEWAY_AUTH_FAILURE, MCP_SERVER_GATEWAY_RECONNECT_HINT } from "../Config/McpServerGatewayConfig";
import type { McpServerCallContext } from "../Interfaces/McpServerCallContext";
import type { McpServerCallResult } from "../Interfaces/McpServerCallResult";
import type { ProjectMcpCallRequest } from "../Interfaces/ProjectMcpCallRequest";
import { McpProjectFileLinks } from "./McpProjectFileLinks";
import { McpServerResultMapper } from "./McpServerResultMapper";

export class ProjectMcpToolCaller
{
  private readonly record: (event: NoSvgAgentEvent, call: McpServerCallContext) => void;
  private readonly now: () => number;
  private readonly running = new Map<string, { readonly controller: AbortController; readonly resolve: ProjectMcpCallRequest["resolve"] }>();
  private readonly waiting: (() => void)[] = [];
  private active = 0;

  constructor(record: (event: NoSvgAgentEvent, call: McpServerCallContext) => void, now: () => number = () => performance.now())
  {
    this.record = record;
    this.now = now;
  }

  async call(request: ProjectMcpCallRequest): Promise<McpServerCallResult>
  {
    const controller = new AbortController();
    const started = this.now();
    let holdsSlot = false;

    this.running.set(request.requestId, { controller, resolve: request.resolve });
    this.record({ ...this.base(request), type: "tool-requested" }, request.call);

    try {
      await this.slot(controller.signal);
      holdsSlot = true;

      const binding = request.resolve();

      if (binding === undefined) {
        this.finish(request, "error", started);

        return McpServerResultMapper.error(`${request.binding.modelName} is no longer offered by NoSVG; list the tools again.`);
      }

      this.record({ ...this.base(request), type: "tool-execution-started" }, request.call);

      const result = ProjectMcpToolCaller.toResult(await binding.call(request.arguments, controller.signal, { interactive: false }));

      this.finish(request, result.isError ? "error" : "read", started);

      return result;
    } catch (error) {
      const cancelled = controller.signal.aborted;

      this.finish(request, cancelled ? "cancelled" : "error", started);

      return McpServerResultMapper.error(cancelled ? "The call was cancelled." : `${McpErrorSanitizer.message(error)}\n${MCP_SERVER_GATEWAY_RECONNECT_HINT}`);
    } finally {
      this.running.delete(request.requestId);

      if (holdsSlot) {
        this.active -= 1;
        this.waiting.shift()?.();
      }
    }
  }

  cancel(requestId: string): void
  {
    this.running.get(requestId)?.controller.abort();
  }

  cancelAll(): void
  {
    for (const { controller } of this.running.values()) {
      controller.abort();
    }
  }

  cancelRevoked(): void
  {
    for (const { controller, resolve } of this.running.values()) {
      if (resolve() === undefined) {
        controller.abort();
      }
    }
  }

  private async slot(signal: AbortSignal): Promise<void>
  {
    while (this.active >= MCP_SERVER_GATEWAY.maxConcurrentCalls) {
      signal.throwIfAborted();

      await new Promise<void>((resolve) => {
        const wake = (): void => {
          signal.removeEventListener("abort", abandon);
          resolve();
        };

        const abandon = (): void => {
          this.waiting.splice(this.waiting.indexOf(wake), 1);
          resolve();
        };

        this.waiting.push(wake);
        signal.addEventListener("abort", abandon, { once: true });
      });
    }

    signal.throwIfAborted();
    this.active += 1;
  }

  private finish(request: ProjectMcpCallRequest, category: NoSvgToolResultCategory, started: number): void
  {
    const summary = `${request.binding.serverDisplayName}: ${request.binding.toolName}`;

    this.record({ ...this.base(request), type: "tool-result", category, durationMs: Math.round(this.now() - started), summary }, request.call);
  }

  private base(request: ProjectMcpCallRequest): {
    readonly agentId: string;
    readonly mode: "svg-editor";
    readonly contextKey: string;
    readonly turnId: string;
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
  }
  {
    const { callId } = request.call;

    return { agentId: MCP_SERVER_AGENT_ID, mode: "svg-editor", contextKey: "mcp:project-servers", turnId: callId, stepNumber: 1, toolName: request.binding.modelName, toolCallId: callId };
  }

  private static toResult(result: McpCallResult): McpServerCallResult
  {
    const conversion = McpContentConverter.toPiContent(result.isError ? { ...result, structuredContent: null } : result);
    const content = conversion.content.map((block) => block.type === "text" ? { type: "text" as const, text: block.text } : { type: "image" as const, mimeType: block.mimeType, data: block.data });

    if (result.isError) {
      const redacted = content.map((block) => block.type === "text" ? { ...block, text: McpErrorSanitizer.redact(block.text) } : block);
      const authFailure = redacted.some((block) => block.type === "text" && MCP_SERVER_GATEWAY_AUTH_FAILURE.test(block.text));

      return { content: authFailure ? [...redacted, { type: "text", text: MCP_SERVER_GATEWAY_RECONNECT_HINT }] : redacted, isError: true };
    }

    const links = (result.kept?.files ?? []).map((file) => ({ type: "resource_link" as const, uri: McpProjectFileLinks.uri(file.id), name: file.name, mimeType: file.mediaType }));
    const structured = result.structuredContent;

    if (structured === null || JSON.stringify(structured).length > MCP_MAX_RESULT_BYTES) {
      return { content: [...content, ...links], isError: false };
    }

    return { content: [...content, ...links], isError: false, structuredContent: structured };
  }
}
