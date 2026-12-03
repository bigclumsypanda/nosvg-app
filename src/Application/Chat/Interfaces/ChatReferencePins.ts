import type { ChatScope } from "./ChatScope";

export interface ChatReferencePins
{
  get(scope: ChatScope, chatId: string): Promise<boolean | null>;
  set(scope: ChatScope, chatId: string, advertised: boolean): Promise<void>;
}
