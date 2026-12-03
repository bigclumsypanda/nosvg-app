import type { AgentFollowMode } from "@/Application/Preferences/Types/AgentFollowMode";

export interface AgentFollowDirectorContext
{
  readonly mode: () => AgentFollowMode;
  readonly activeChatId: () => string | null;
  readonly mcpModeActive: () => boolean;
  readonly onFrameFollowed: (frameId: string) => void;
  readonly now?: () => number;
}
