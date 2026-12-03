import type { ChatScope } from "../Interfaces/ChatScope";

export class ChatScopeKey
{
  static forScope(scope: ChatScope, chatId: string): string
  {
    return `project:${scope.projectId}/pack:${scope.packId}/chat:${chatId}`;
  }

  static assertValid(scope: ChatScope): void
  {
    if (scope.projectId.trim().length === 0) {
      throw new Error("chat scope projectId must be non-empty");
    }

    if (scope.packId.trim().length === 0) {
      throw new Error("chat scope packId must be non-empty");
    }
  }
}
