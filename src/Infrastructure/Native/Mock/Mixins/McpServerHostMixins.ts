import type { McpServerStartRequest } from "@/Application/Ports/Interfaces/McpServerStartRequest";
import type { McpServerHostListener } from "@/Application/Ports/Types/McpServerHostListener";
import type { McpServerHostReply } from "@/Application/Ports/Types/McpServerHostReply";
import type { McpServerHostRequest } from "@/Application/Ports/Types/McpServerHostRequest";
import type { McpServerStatus } from "@/Application/Ports/Types/McpServerStatus";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const mcpServerHostMockMethods = {
  startMcpServer(this: MockNativeBridge, request: McpServerStartRequest): Promise<McpServerStatus>
  {
    this.calls.push("startMcpServer");
    this.mcpServerInstructions = request.instructions;

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const host = request.exposure === "loopback" ? "127.0.0.1" : "192.168.0.10";
    this.mcpServerStatus = { state: "running", url: `http://${host}:${request.port}/mcp`, exposure: request.exposure, port: request.port };

    return Promise.resolve(this.mcpServerStatus);
  },

  setMcpServerInstructions(this: MockNativeBridge, instructions: string): Promise<void>
  {
    this.calls.push("setMcpServerInstructions");
    this.mcpServerInstructions = instructions;

    return Promise.resolve();
  },

  stopMcpServer(this: MockNativeBridge): Promise<McpServerStatus>
  {
    this.calls.push("stopMcpServer");
    this.mcpServerStatus = { state: "stopped" };

    return Promise.resolve(this.mcpServerStatus);
  },

  getMcpServerStatus(this: MockNativeBridge): Promise<McpServerStatus>
  {
    return Promise.resolve(this.mcpServerStatus);
  },

  respondToMcpServer(this: MockNativeBridge, requestId: string, reply: McpServerHostReply): Promise<void>
  {
    this.mcpServerReplies.set(requestId, reply);

    return Promise.resolve();
  },

  listenForMcpServerRequests(this: MockNativeBridge, listener: McpServerHostListener): Promise<() => void>
  {
    this.mcpServerListeners.add(listener);

    return Promise.resolve(() => {
      this.mcpServerListeners.delete(listener);
    });
  },

  emitMcpServerRequest(this: MockNativeBridge, request: McpServerHostRequest): void
  {
    for (const listener of this.mcpServerListeners) {
      listener(request);
    }
  },
};
