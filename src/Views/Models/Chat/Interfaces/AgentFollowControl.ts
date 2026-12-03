import type { AgentFollowMode } from "@/Application/Preferences/Types/AgentFollowMode";

export interface AgentFollowControl
{
  readonly mode: AgentFollowMode;
  readonly onModeChange: (mode: AgentFollowMode) => void;
}
