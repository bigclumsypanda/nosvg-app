import type { NoSvgAgentEvent } from "../../Types/NoSvgAgentEvent";

export type AgentToolRequestedEvent = Extract<NoSvgAgentEvent, { readonly type: "tool-requested" }>;

export type AgentToolResultEvent = Extract<NoSvgAgentEvent, { readonly type: "tool-result" }>;
