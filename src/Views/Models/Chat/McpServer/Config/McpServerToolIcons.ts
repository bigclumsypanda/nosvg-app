import { BookOpen, Eye, FlaskConical, FolderCog, Frame, type LucideIcon, PenTool, Plug, ShieldCheck, Sparkles, SquarePen } from "lucide-react";

import type { McpServerToolGroupId } from "../../Types/McpServerToolGroupId";
import type { McpServerToolPresetId } from "../../Types/McpServerToolPresetId";

export const MCP_SERVER_TOOL_GROUP_ICONS = {
  mcp: Plug,
  read: Eye,
  edit: PenTool,
  frames: Frame,
  project: FolderCog,
  experimental: FlaskConical,
} satisfies Record<McpServerToolGroupId, LucideIcon>;

export const MCP_SERVER_TOOL_PRESET_ICONS = {
  full: Sparkles,
  safe: ShieldCheck,
  layers: SquarePen,
  read: BookOpen,
} satisfies Record<McpServerToolPresetId, LucideIcon>;
