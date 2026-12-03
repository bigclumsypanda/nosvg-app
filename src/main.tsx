// Must stay the first import: it runs before react-dom's one-time capability check.
import "@/Views/Lib/ReactPerformanceTracks/DisableReactPerformanceTracks";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { InitialPreferencesLoader } from "@/Application/Preferences/Models/InitialPreferencesLoader";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { McpRuntimeFactory } from "@/Composition/McpRuntimeFactory";
import { NativeBridgeFactory } from "@/Composition/NativeBridgeFactory";
import { NativeRuntimeDetector } from "@/Composition/NativeRuntimeDetector";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { AseEncoder } from "@/Infrastructure/Export/Aseprite/Models/AseEncoder";
import { OraEncoder } from "@/Infrastructure/Export/Ora/Models/OraEncoder";
import { PsdEncoder } from "@/Infrastructure/Export/Psd/Models/PsdEncoder";
import { ModelCatalogAdapter } from "@/Infrastructure/Native/Tauri/Adapters/ModelCatalogAdapter";
import { AppBootstrap } from "@/Views/Layouts/AppBootstrap";
import { ErrorBoundary } from "@/Views/Layouts/ErrorBoundary";
import { NativeContextMenuGuard } from "@/Views/Lib/ContextMenu/NativeContextMenuGuard";
import { InlineStyleNonce } from "@/Views/Lib/Csp/InlineStyleNonce";
import { BundledFontFaces } from "@/Views/Lib/Fonts/BundledFontFaces";
import { BrowserShortcutGuard } from "@/Views/Lib/Keyboard/BrowserShortcutGuard";
import { ExternalLinkGuard } from "@/Views/Lib/Navigation/ExternalLinkGuard";
import { ScrollbarStyle } from "@/Views/Lib/Scrollbars/ScrollbarStyle";
import { ThemeController } from "@/Views/Providers/Theme/Models/ThemeController";
import { I18nInitializer } from "@/Views/Translations";

import "./index.css";

async function boot(): Promise<void>
{
  const bridge = NativeBridgeFactory.create();

  try {
    await startApplication(bridge);
  } finally {
    const reveal = (): void => {
      void bridge.showWindow().catch((error: unknown) => {
        console.warn("[nosvg] failed to reveal the main window", error);
      });
    };

    requestAnimationFrame(() => requestAnimationFrame(reveal));
    window.setTimeout(reveal, 250);
  }
}

async function startApplication(bridge: NativeBridge): Promise<void>
{
  const persistence = DatabaseServiceFactory.create(bridge);
  const preferences = PreferencesServiceFactory.create(persistence.preferences);

  const piRuntime = PiRuntimeFactory.create({
    repository: persistence.providers,
    credentialPort: bridge,
    modelVisibilityStorage: persistence.preferences,
    loopback: bridge,
    ...(NativeRuntimeDetector.isTauriWebview() ? { providerHttp: bridge, modelCatalog: ModelCatalogAdapter.create() } : {}),
  });

  const mcpServices = McpRuntimeFactory.create(bridge);
  const layeredEncoders = { psd: new PsdEncoder(), ora: new OraEncoder(), aseprite: new AseEncoder() };

  await persistence.init();
  const initial = await InitialPreferencesLoader.load(preferences);

  I18nInitializer.setup(initial.locale);
  ThemeController.apply(initial.themeMode);

  await bridge.setWebviewZoom(initial.interfaceScale).catch((error: unknown) => {
    console.warn("[nosvg] failed to apply interface scale", error);
  });

  BundledFontFaces.register();
  NativeContextMenuGuard.install();
  BrowserShortcutGuard.install();
  ExternalLinkGuard.install(bridge);
  InlineStyleNonce.share(document);
  ScrollbarStyle.apply(document);

  const frontendEnv = {
    VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
    VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
    VITE_APP_DEBUG: import.meta.env.VITE_APP_DEBUG,
  };

  const rootElement = document.getElementById("root");

  if (rootElement === null) {
    throw new Error("No #root element found in index.html");
  }

  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <AppBootstrap
          env={frontendEnv}
          bridge={bridge}
          persistence={persistence}
          preferences={preferences}
          piRuntime={piRuntime}
          mcpServices={mcpServices}
          initialThemeMode={initial.themeMode}
          initialInterfaceScale={initial.interfaceScale}
          layeredEncoders={layeredEncoders}
        />
      </ErrorBoundary>
    </StrictMode>,
  );
}

void boot();
