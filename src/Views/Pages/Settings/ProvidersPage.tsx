import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { WorkspacePage } from "@/Views/Components/Editor/Workspace/WorkspacePage";
import { PiProviderSettings } from "@/Views/Containers/Providers/PiProviderSettings";

export function ProvidersPage({ providerRegistry, authPort }: { readonly providerRegistry: PiProviderRegistry; readonly authPort: PiAuthPort })
{
  const { t } = useTranslation("home");

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("shell.pages.providers.title"), description: t("shell.pages.providers.description"), icon: Sparkles }}
      testId="providers-page"
    >
      <PiProviderSettings providerRegistry={providerRegistry} authPort={authPort} />
    </WorkspacePage>
  );
}
