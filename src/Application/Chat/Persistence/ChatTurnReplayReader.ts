import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";

export class ChatTurnReplayReader
{
  private static readonly ROLES = new Set(["user", "assistant", "toolResult"]);
  private static readonly MAX_MESSAGES = 4_000;

  static read(value: unknown): AgentTurnReplay | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;
    const messages = record["messages"];
    const leading = record["leading"];
    const droppedTurns = record["droppedTurns"];

    if (!Array.isArray(messages) || messages.length === 0 || messages.length > ChatTurnReplayReader.MAX_MESSAGES) {
      return null;
    }

    const valid = messages.every((message: unknown) => ChatTurnReplayReader.isMessage(message)) && (leading === undefined || ChatTurnReplayReader.isSystem(leading));

    if (!valid) {
      return null;
    }

    return {
      messages: messages as Readonly<Record<string, unknown>>[],
      ...(leading === undefined ? {} : { leading: leading as Readonly<Record<string, unknown>> }),
      ...(Number.isSafeInteger(droppedTurns) ? { droppedTurns: droppedTurns as number } : {}),
    };
  }

  private static isMessage(value: unknown): boolean
  {
    if (ChatTurnReplayReader.isSystem(value)) {
      return true;
    }

    if (typeof value !== "object" || value === null) {
      return false;
    }

    const message = value as Record<string, unknown>;

    return typeof message["role"] === "string" && ChatTurnReplayReader.ROLES.has(message["role"]) && Array.isArray(message["content"]);
  }

  private static isSystem(value: unknown): boolean
  {
    if (typeof value !== "object" || value === null) {
      return false;
    }

    const message = value as Record<string, unknown>;
    const content = message["content"];

    return message["role"] === "system" && (typeof content === "string" || Array.isArray(content));
  }
}
