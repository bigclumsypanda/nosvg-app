import type { HomeView } from "./HomeView";

export type HomeSettingsView = Exclude<HomeView, "projects">;
