import { Eye, EyeOff, type LucideIcon, ScanEye } from "lucide-react";

import type { AgentFollowMode } from "@/Application/Preferences/Types/AgentFollowMode";

export const AGENT_FOLLOW_MODE_ICONS = {
  animated: ScanEye,
  instant: Eye,
  off: EyeOff,
} satisfies Record<AgentFollowMode, LucideIcon>;
