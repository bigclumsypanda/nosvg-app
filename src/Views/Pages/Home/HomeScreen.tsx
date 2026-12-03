import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import { AppRail } from "@/Views/Components/App/AppRail";
import { RailPage } from "@/Views/Components/App/RailPage";
import { Tabs, TabsContent } from "@/Views/Components/Ui/tabs";
import { TooltipProvider } from "@/Views/Components/Ui/tooltip";
import { HomeProjectsPanel } from "@/Views/Containers/Home/HomeProjectsPanel";
import type { OpenProjectFileOutcome } from "@/Views/Layouts/Shell/Interfaces/Transition";
import type { AppRailMode } from "@/Views/Models/App/Interfaces/AppRailMode";
import { HOME_RAIL_ITEMS } from "@/Views/Models/Home/Config/HomeRailItems";
import type { HomeSettingsSlot } from "@/Views/Models/Home/Interfaces/HomeSettingsSlot";
import type { HomeSettingsView } from "@/Views/Models/Home/Types/HomeSettingsView";
import type { HomeView } from "@/Views/Models/Home/Types/HomeView";

export interface HomeScreenProps
{
  readonly service: HomeService;
  readonly settings: HomeSettingsSlot;
  readonly railMode?: AppRailMode;
  readonly onProjectFileOpened?: (outcome: OpenProjectFileOutcome) => void;
}

const SETTINGS_VIEWS: readonly HomeSettingsView[] = ["providers", "skills", "servers", "mcpMode", "settings", "about"];

export function HomeScreen({ service, settings, railMode, onProjectFileOpened }: HomeScreenProps)
{
  const { t } = useTranslation();
  const [view, setView] = useState<HomeView>("projects");

  return (
    <TooltipProvider>
      <Tabs
        className="flex h-full w-full flex-row gap-0 bg-muted/20"
        data-testid="home-screen"
        orientation="vertical"
        value={view}
        onValueChange={(next) => setView(next as HomeView)}
      >
        <AppRail items={HOME_RAIL_ITEMS} label={t("home:rail.label")} mode={railMode} status={settings.status} testIdPrefix="home-rail" />
        <TabsContent className="min-h-0 min-w-0" value="projects">
          <HomeProjectsPanel service={service} status={settings.status} onOpenSettings={setView} onProjectFileOpened={onProjectFileOpened} />
        </TabsContent>
        {SETTINGS_VIEWS.map((page) => (
          <RailPage key={page} value={page}>
            {settings.pages[page]}
          </RailPage>
        ))}
      </Tabs>
    </TooltipProvider>
  );
}
