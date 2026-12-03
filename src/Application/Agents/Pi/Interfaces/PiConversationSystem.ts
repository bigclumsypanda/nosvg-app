import type { SystemMessage } from "@earendil-works/pi-ai";

export interface PiConversationSystem
{
  readonly leading: SystemMessage;
  readonly opens: boolean;
  readonly update: SystemMessage | null;
}
