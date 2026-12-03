import { useEffect, useMemo } from "react";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { RecoveryServiceFactory } from "@/Application/Persistence/Recovery/RecoveryServiceFactory";
import { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";
import { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";
import { AppConfigLoader } from "@/Views/Config/AppConfig/Models/AppConfigLoader";
import { AppShell } from "@/Views/Layouts/AppShell";
import { type AppBootstrapProps } from "@/Views/Layouts/Bootstrap/Interfaces/AppBootstrapProps";
import { StartupGate } from "@/Views/Layouts/StartupGate";
import { ExperimentalFeaturesProvider } from "@/Views/Providers/Experimental/experimental-features-provider";
import { InterfaceScaleProvider } from "@/Views/Providers/InterfaceScale/interface-scale-provider";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { PersistenceProvider } from "@/Views/Providers/Persistence/persistence-provider";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";
import { AppUpdatesProvider } from "@/Views/Providers/Updates/app-updates-provider";
import { WelcomeTourProvider } from "@/Views/Providers/WelcomeTour/welcome-tour-provider";

export function AppBootstrap({
  env,
  bridge,
  persistence,
  preferences,
  piRuntime,
  mcpServices,
  initialThemeMode,
  initialInterfaceScale,
  layeredEncoders,
}: AppBootstrapProps)
{
  const config = AppConfigLoader.load(env);
  const recovery = useMemo(() => RecoveryServiceFactory.create(bridge), [bridge]);
  const experiments = useMemo(() => new ExperimentalFeatureStore(preferences), [preferences]);
  const updates = useMemo(() => new AppUpdateService({ port: bridge, preferences }), [bridge, preferences]);
  const homeService = useMemo(() => HomeServiceFactory.create(bridge, persistence, recovery, layeredEncoders), [bridge, persistence, recovery, layeredEncoders]);

  useEffect(() => {
    document.title = config.appName;
  }, [config.appName]);

  return (
    <PreferencesProvider preferences={preferences}>
      <ExperimentalFeaturesProvider store={experiments}>
        <ThemeProvider preferences={preferences} initialMode={initialThemeMode}>
          <InterfaceScaleProvider bridge={bridge} preferences={preferences} initialScale={initialInterfaceScale}>
            <NotificationsProvider>
              <StartupGate bridge={bridge}>
                <PersistenceProvider persistence={persistence}>
                  <AppUpdatesProvider browser={bridge} service={updates}>
                    <WelcomeTourProvider>
                      <AppShell
                        bridge={bridge}
                        homeService={homeService}
                        piRuntime={piRuntime}
                        mcpServices={mcpServices}
                      />
                    </WelcomeTourProvider>
                  </AppUpdatesProvider>
                </PersistenceProvider>
              </StartupGate>
            </NotificationsProvider>
          </InterfaceScaleProvider>
        </ThemeProvider>
      </ExperimentalFeaturesProvider>
    </PreferencesProvider>
  );
}
