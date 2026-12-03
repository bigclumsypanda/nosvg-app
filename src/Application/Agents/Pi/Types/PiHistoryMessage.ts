import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";

export type PiHistoryMessage = { readonly role: "user" | "assistant"; readonly text: string } | { readonly role: "turn"; readonly replay: AgentTurnReplay } | {
  readonly role: "system";
  readonly message: Readonly<Record<string, unknown>>;
};
