import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { PiToolArgumentNormalizer } from "@/Application/Agents/Pi/Models/PiToolArgumentNormalizer";
import { NoSvgToolExecutorFactory } from "@/Application/Agents/Tools/NoSvgToolExecutorFactory";
import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";
import type { CallRequest } from "@/Application/McpServer/Types/CallRequest";
import type { McpServerHostReply } from "@/Application/Ports/Types/McpServerHostReply";
import type { McpServerHostRequest } from "@/Application/Ports/Types/McpServerHostRequest";

import { MCP_PROJECT_FILE_READ_TOOL, MCP_SERVER_AGENT_ID, MCP_SERVER_EDIT_LOCK_IDLE_MS } from "../Config/McpServerConfig";
import type { McpServerCallContext } from "../Interfaces/McpServerCallContext";
import type { McpServerCallResult } from "../Interfaces/McpServerCallResult";
import type { McpServerToolServiceDependencies } from "../Interfaces/McpServerToolServiceDependencies";
import type { McpServerToolSet } from "../Interfaces/McpServerToolSet";
import { McpServerEditLockHold } from "./McpServerEditLockHold";
import { McpServerResourceService } from "./McpServerResourceService";
import { McpServerResultMapper } from "./McpServerResultMapper";
import { ProjectMcpToolCaller } from "./ProjectMcpToolCaller";
import { ProjectMcpToolExposure } from "./ProjectMcpToolExposure";

// MCP clients may send requests in parallel, but mutations must never interleave: calls run one at a time.
export class McpServerToolService
{
  private readonly dependencies: McpServerToolServiceDependencies;
  private readonly projectCalls: ProjectMcpToolCaller;
  private readonly resources: McpServerResourceService;
  private readonly hold: McpServerEditLockHold | null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly ownCalls = new Map<string, AbortController>();

  constructor(dependencies: McpServerToolServiceDependencies)
  {
    this.dependencies = dependencies;
    this.projectCalls = new ProjectMcpToolCaller((event, call) => dependencies.onEvent(event, call));
    this.hold = dependencies.editLock === undefined ? null : new McpServerEditLockHold(dependencies.editLock, MCP_SERVER_EDIT_LOCK_IDLE_MS);
    this.resources = new McpServerResourceService({ projectFiles: () => dependencies.projectFiles?.() ?? null, isReadable: () => this.isEnabled(MCP_PROJECT_FILE_READ_TOOL) });
  }

  async handle(request: McpServerHostRequest): Promise<McpServerHostReply | null>
  {
    if (request.kind === "cancelCall") {
      this.projectCalls.cancel(request.requestId);
      this.ownCalls.get(request.requestId)?.abort();

      return null;
    }

    if (McpServerResourceService.handles(request)) {
      return this.resources.handle(request);
    }

    const name = request.kind === "callTool" ? request.name : "";
    const resolve = (): McpToolBinding | undefined => this.isEnabled(name) ? this.projectTools().find((candidate) => candidate.modelName === name) : undefined;
    const binding = request.kind === "callTool" ? resolve() : undefined;

    if (request.kind === "callTool" && binding !== undefined) {
      const call = { callId: this.createCallId(), clientName: request.clientName ?? null };
      const value = await this.projectCalls.call({ binding, resolve, arguments: McpServerToolService.asArguments(request.arguments), requestId: request.requestId, call });

      return { status: "ok", value };
    }

    const controller = new AbortController();
    const accepted = request.kind === "callTool" ? this.enabledTools() : null;

    accepted?.catch(() => undefined);

    if (request.kind === "callTool") {
      this.ownCalls.set(request.requestId, controller);
    }

    const task = this.queue.then(() => this.dispatch(request, accepted, controller.signal));
    this.queue = task.catch(() => undefined);

    try {
      return await task;
    } finally {
      if (request.kind === "callTool") {
        this.ownCalls.delete(request.requestId);
      }
    }
  }

  cancelAllCalls(): void
  {
    this.projectCalls.cancelAll();

    for (const controller of this.ownCalls.values()) {
      controller.abort();
    }
  }

  cancelRevokedProjectCalls(): void
  {
    this.projectCalls.cancelRevoked();
  }

  private async dispatch(request: Extract<McpServerHostRequest, { kind: "listTools" | "callTool" }>, accepted: Promise<McpServerToolSet> | null, signal: AbortSignal): Promise<McpServerHostReply>
  {
    if (signal.aborted) {
      return { status: "ok", value: McpServerResultMapper.error("The call was cancelled.") };
    }

    try {
      const toolSet = await (accepted ?? this.enabledTools());

      if (request.kind === "listTools") {
        const own = toolSet.tools.map((tool) => McpServerResultMapper.toDescriptor(tool));
        const shared = this.projectTools().filter((binding) => this.isEnabled(binding.modelName)).map((binding) => ProjectMcpToolExposure.descriptor(binding));

        return { status: "ok", value: [...own, ...shared] };
      }

      if (!this.isEnabled(request.name)) {
        return { status: "ok", value: McpServerResultMapper.error(`tool '${request.name}' is switched off in NoSVG's MCP server settings`) };
      }

      return { status: "ok", value: await this.callTool(toolSet, request, signal) };
    } catch (error) {
      return { status: "failed", message: error instanceof Error ? error.message : "NoSVG could not handle the MCP request" };
    }
  }

  private async enabledTools(): Promise<McpServerToolSet>
  {
    const toolSet = await this.dependencies.resolveToolSet();

    return { ...toolSet, tools: toolSet.tools.filter((tool) => this.isEnabled(tool.name)) };
  }

  private isEnabled(name: string): boolean
  {
    return this.dependencies.isToolEnabled?.(name) ?? true;
  }

  private projectTools(): readonly McpToolBinding[]
  {
    return this.dependencies.projectTools?.() ?? [];
  }

  private static asArguments(value: unknown): Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
  }

  private async callTool(toolSet: McpServerToolSet, request: CallRequest, signal: AbortSignal): Promise<McpServerCallResult>
  {
    const call: McpServerCallContext = { callId: this.createCallId(), clientName: request.clientName ?? null };

    const executor = NoSvgToolExecutorFactory.create(toolSet.tools, {
      contextKey: toolSet.contextKey,
      isCurrent: toolSet.isCurrent,
      getStepNumber: () => 1,
      ...(toolSet.currentRevision === undefined ? {} : { currentRevision: toolSet.currentRevision }),
      emit: (event) => this.dependencies.onEvent(event, call),
      createBase: () => ({ agentId: MCP_SERVER_AGENT_ID, mode: "svg-editor" as const, contextKey: toolSet.contextKey, turnId: call.callId }),
    });

    const input = McpServerToolService.normalizeArguments(toolSet.tools, request);

    const hold = toolSet.tools.find((tool) => tool.name === request.name)?.kind === "mutation" ? this.hold : null;

    hold?.enter();

    try {
      const linkable = this.isEnabled(MCP_PROJECT_FILE_READ_TOOL) ? request.name : "";

      return McpServerResultMapper.toCallResult(await executor.execute(request.name, input, call.callId, signal), linkable);
    } catch (error) {
      return McpServerResultMapper.error(error instanceof Error ? error.message : "tool execution failed");
    } finally {
      hold?.leave();
    }
  }

  private static normalizeArguments(tools: readonly NoSvgBoundTool[], request: CallRequest): unknown
  {
    const tool = tools.find((candidate) => candidate.name === request.name);

    if (tool === undefined) {
      return request.arguments;
    }

    return PiToolArgumentNormalizer.normalize(request.arguments ?? {}, tool.inputSchema);
  }

  private createCallId(): string
  {
    return this.dependencies.createCallId?.() ?? crypto.randomUUID();
  }
}
