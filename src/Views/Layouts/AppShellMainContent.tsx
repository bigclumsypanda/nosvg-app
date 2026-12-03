import { AgentLibraryPage } from "@/Views/Containers/Projects/AgentLibraryPage";
import { AboutPage } from "@/Views/Pages/About/AboutPage";
import { HomeScreen } from "@/Views/Pages/Home/HomeScreen";
import { McpServerPage } from "@/Views/Pages/Settings/McpServerPage";
import { ProvidersPage } from "@/Views/Pages/Settings/ProvidersPage";
import { SettingsPage } from "@/Views/Pages/Settings/SettingsPage";
import { useAppInfo } from "@/Views/Providers/AppInfo/app-info-context";

import type { AppShellMainContentProps } from "./Shell/Interfaces/AppShellMainContentProps";

export function AppShellMainContent({
  homeService,
  bridge,
  piRuntime,
  mcpServer,
  agentSetup,
  railMode,
  librarySkills,
  libraryMcp,
  onProjectFileOpened,
}: AppShellMainContentProps)
{
  const appInfo = useAppInfo();

  const pages = {
    providers: <ProvidersPage authPort={piRuntime.authPort} providerRegistry={piRuntime.providerRegistry} />,
    skills: <AgentLibraryPage section="skills" skillsService={librarySkills} mcpService={libraryMcp} />,
    servers: <AgentLibraryPage section="mcp" skillsService={librarySkills} mcpService={libraryMcp} />,
    mcpMode: <McpServerPage browser={bridge} controller={mcpServer} />,
    settings: <SettingsPage bridge={bridge} providerRegistry={piRuntime.providerRegistry} />,
    about: <AboutPage bridge={bridge} providerRegistry={piRuntime.providerRegistry} appVersion={appInfo.version} />,
  };

  return (
    <HomeScreen
      service={homeService}
      settings={{ pages, status: agentSetup }}
      railMode={railMode}
      onProjectFileOpened={onProjectFileOpened}
    />
  );
}
