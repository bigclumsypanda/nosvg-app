import { Bot, FolderCog, FolderOpen, Frame, Info, Server, Settings, Sparkles } from "lucide-react";

import type { AppRailItem } from "@/Views/Models/App/Interfaces/AppRailItem";

import type { EditorWorkspacePage } from "../../Layout/Types/EditorWorkspacePage";
import type { EditorWorkspaceView } from "../../Layout/Types/EditorWorkspaceView";

export const EDITOR_WORKSPACE_TABS: readonly AppRailItem<EditorWorkspaceView>[] = [
  { value: "canvas", labelKey: "editor:workspaceTabs.canvas", captionKey: "common:rail.captions.canvas", icon: Frame },
  { value: "project", labelKey: "editor:workspaceTabs.project", captionKey: "common:rail.captions.project", icon: FolderCog },
  { value: "files", labelKey: "editor:workspaceTabs.files", captionKey: "common:rail.captions.files", icon: FolderOpen },
  { value: "agent", labelKey: "editor:workspaceTabs.agent", captionKey: "common:rail.captions.agent", icon: Bot },
  { value: "providers", labelKey: "editor:workspaceTabs.providers", captionKey: "common:rail.captions.providers", icon: Sparkles, topic: "providers" },
  { value: "mcp", labelKey: "editor:workspaceTabs.mcp", captionKey: "common:rail.captions.mcpMode", icon: Server, topic: "mcpMode" },
  { value: "settings", labelKey: "editor:workspaceTabs.settings", captionKey: "common:rail.captions.settings", icon: Settings },
  { value: "about", labelKey: "editor:workspaceTabs.about", captionKey: "common:rail.captions.about", icon: Info },
];

export const EDITOR_KEEP_MOUNTED_PAGES: readonly EditorWorkspacePage[] = ["files"];

export const EDITOR_WORKSPACE_PAGES: readonly EditorWorkspacePage[] = ["project", "files", "agent", "providers", "mcp", "settings", "about"];
