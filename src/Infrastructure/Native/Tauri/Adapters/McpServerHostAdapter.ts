import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { McpServerHostPort } from "@/Application/Ports/Interfaces/McpServerHostPort";
import type { McpServerStartRequest } from "@/Application/Ports/Interfaces/McpServerStartRequest";
import type { McpServerHostListener } from "@/Application/Ports/Types/McpServerHostListener";
import type { McpServerHostReply } from "@/Application/Ports/Types/McpServerHostReply";
import type { McpServerStatus } from "@/Application/Ports/Types/McpServerStatus";

import { MCP_SERVER_REQUEST_EVENT } from "../Config/McpServerHostConfig";
import { McpServerWire } from "../Models/McpServerWire";

export class McpServerHostAdapter
{
  static create(): McpServerHostPort
  {
    return {
      async startMcpServer(request: McpServerStartRequest): Promise<McpServerStatus>
      {
        return McpServerWire.toStatus(await McpServerHostAdapter.call("mcp_server.start", { request }));
      },

      async setMcpServerInstructions(instructions: string): Promise<void>
      {
        await McpServerHostAdapter.call("mcp_server.set_instructions", { request: { instructions } });
      },

      async stopMcpServer(): Promise<McpServerStatus>
      {
        return McpServerWire.toStatus(await McpServerHostAdapter.call("mcp_server.stop"));
      },

      async getMcpServerStatus(): Promise<McpServerStatus>
      {
        return McpServerWire.toStatus(await McpServerHostAdapter.call("mcp_server.status"));
      },

      async respondToMcpServer(requestId: string, reply: McpServerHostReply): Promise<void>
      {
        await McpServerHostAdapter.call("mcp_server.respond", { request: { requestId, reply } });
      },

      async listenForMcpServerRequests(listener: McpServerHostListener): Promise<() => void>
      {
        return listen<unknown>(MCP_SERVER_REQUEST_EVENT, (event) => {
          const request = McpServerWire.toRequest(event.payload);

          if (request !== null) {
            listener(request);
          }
        });
      },
    };
  }

  private static async call(command: string, args?: Record<string, unknown>): Promise<unknown>
  {
    try {
      return await invoke<unknown>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
