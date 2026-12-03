import { BookMarked, Info, LayoutGrid, Plug, Server, Settings, Sparkles } from "lucide-react";

import type { AppRailItem } from "@/Views/Models/App/Interfaces/AppRailItem";

import type { HomeView } from "../Types/HomeView";

export const HOME_RAIL_ITEMS: readonly AppRailItem<HomeView>[] = [
  { value: "projects", labelKey: "home:rail.projects", captionKey: "common:rail.captions.projects", icon: LayoutGrid },
  { value: "providers", labelKey: "home:rail.providers", captionKey: "common:rail.captions.providers", icon: Sparkles, topic: "providers" },
  { value: "skills", labelKey: "home:rail.skills", captionKey: "common:rail.captions.skills", icon: BookMarked, topic: "skills" },
  { value: "servers", labelKey: "home:rail.servers", captionKey: "common:rail.captions.servers", icon: Plug, topic: "servers" },
  { value: "mcpMode", labelKey: "home:rail.mcpMode", captionKey: "common:rail.captions.mcpMode", icon: Server, topic: "mcpMode" },
  { value: "settings", labelKey: "home:rail.settings", captionKey: "common:rail.captions.settings", icon: Settings },
  { value: "about", labelKey: "home:rail.about", captionKey: "common:rail.captions.about", icon: Info },
];
