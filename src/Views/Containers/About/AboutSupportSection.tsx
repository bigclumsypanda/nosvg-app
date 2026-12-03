import { Heart } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AboutActionButton } from "@/Views/Components/About/AboutActionButton";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SUPPORT_PLATFORMS } from "@/Views/Models/About/Config/SupportPlatforms";
import type { AboutSupportSectionProps } from "@/Views/Models/About/Interfaces/AboutSupportSectionProps";
import type { SupportPlatform } from "@/Views/Models/About/Interfaces/SupportPlatform";

export function AboutSupportSection({ bridge }: AboutSupportSectionProps)
{
  const { t } = useTranslation("app");
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const open = (platform: SupportPlatform): void => {
    setFailedUrl(null);
    void bridge.openExternalUrl(platform.url).catch(() => setFailedUrl(platform.url));
  };

  return (
    <PageSection icon={Heart} description={t("support.description")} title={t("support.title")}>
      <p className="leading-relaxed">{t("support.intro")}</p>
      <div className="grid gap-3 @2xl/workspace:grid-cols-3">
        {SUPPORT_PLATFORMS.map((platform) => (
          <AboutActionButton
            key={platform.id}
            description={t(`support.platforms.${platform.id}`)}
            external
            icon={platform.icon}
            testId={`support-${platform.id}`}
            title={platform.name}
            onClick={() => open(platform)}
          />
        ))}
      </div>
      {failedUrl !== null && (
        <p className="text-xs text-destructive" role="alert">
          {t("support.openFailed", { url: failedUrl })}
        </p>
      )}
      <p className="text-muted-foreground">{t("support.thanks")}</p>
    </PageSection>
  );
}
