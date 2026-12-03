import type { SystemMessage, Tool } from "@earendil-works/pi-ai";

export interface PiConversationSystemInput
{
  readonly stored: { readonly leading: SystemMessage | null; readonly updates: readonly SystemMessage[] };
  readonly sections: Readonly<Record<string, string>>;
  readonly tools: readonly Tool[];
  readonly now: number;
}
