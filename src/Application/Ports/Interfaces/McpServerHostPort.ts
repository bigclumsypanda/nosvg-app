import type { McpServerHostListener } from "../Types/McpServerHostListener";
import type { McpServerHostReply } from "../Types/McpServerHostReply";
import type { McpServerStatus } from "../Types/McpServerStatus";
import type { McpServerStartRequest } from "./McpServerStartRequest";

export interface McpServerHostPort
{
  startMcpServer(request: McpServerStartRequest): Promise<McpServerStatus>;
  setMcpServerInstructions(instructions: string): Promise<void>;
  stopMcpServer(): Promise<McpServerStatus>;
  getMcpServerStatus(): Promise<McpServerStatus>;
  respondToMcpServer(requestId: string, reply: McpServerHostReply): Promise<void>;
  listenForMcpServerRequests(listener: McpServerHostListener): Promise<() => void>;
}
