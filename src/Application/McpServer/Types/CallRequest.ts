import type { McpServerHostRequest } from "@/Application/Ports/Types/McpServerHostRequest";

export type CallRequest = Extract<McpServerHostRequest, { kind: "callTool" }>;
