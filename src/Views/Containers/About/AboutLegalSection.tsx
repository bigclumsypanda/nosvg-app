import { FileText, Library, Scale, ScrollText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { AppVersionLabel } from "@/Shared/Lib/Models/AppVersionLabel";
import { AboutActionButton } from "@/Views/Components/About/AboutActionButton";
import { PageSection } from "@/Views/Components/App/PageSection";
import { LegalDocumentDialog } from "@/Views/Containers/App/LegalDocumentDialog";
import { LogViewerDialog } from "@/Views/Containers/App/LogViewerDialog";
import type { LegalDocumentKind } from "@/Views/Models/Legal/LegalDocuments";
import { LEGAL_COPYRIGHT_HOLDER, LEGAL_COPYRIGHT_YEAR } from "@/Views/Models/Legal/LegalDocuments";

export function AboutLegalSection({
  bridge,
  providerRegistry,
  appVersion,
}: {
  readonly bridge?: NativeBridge;
  readonly providerRegistry?: PiProviderRegistry;
  readonly appVersion?: string;
})
{
  const { t } = useTranslation();
  const [legalKind, setLegalKind] = useState<LegalDocumentKind | null>(null);
  const [errorLogOpen, setErrorLogOpen] = useState(false);

  return (
    <PageSection icon={Scale} description={t("app:about.legalDescription")} title={t("app:about.legalTitle")}>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground">{t("app:about.versionLabel")}</span>
          <span data-testid="about-legal-version">{appVersion === undefined ? "—" : AppVersionLabel.format(appVersion)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground">{t("app:about.copyrightHolder")}</span>
          <span>{t("app:about.copyright", { year: LEGAL_COPYRIGHT_YEAR, holder: LEGAL_COPYRIGHT_HOLDER })}</span>
        </div>
      </div>
      <div className="grid gap-3 @2xl/workspace:grid-cols-3">
        <AboutActionButton
          description={t("app:about.licenseHint")}
          icon={FileText}
          testId="about-legal-license"
          title={t("app:about.license")}
          onClick={() => setLegalKind("license")}
        />
        <AboutActionButton
          description={t("app:about.thirdPartyHint")}
          icon={Library}
          testId="about-legal-notices"
          title={t("app:about.thirdParty")}
          onClick={() => setLegalKind("notices")}
        />
        <AboutActionButton
          description={t("app:about.errorLogHint")}
          icon={ScrollText}
          testId="about-legal-errors"
          title={t("app:errorLog.button")}
          onClick={() => setErrorLogOpen(true)}
        />
      </div>
      {legalKind !== null && (
        <LegalDocumentDialog
          kind={legalKind}
          title={t(legalKind === "license" ? "app:about.license" : "app:about.thirdParty")}
          onClose={() => setLegalKind(null)}
        />
      )}
      {errorLogOpen && <LogViewerDialog bridge={bridge} providerRegistry={providerRegistry} onClose={() => setErrorLogOpen(false)} />}
    </PageSection>
  );
}
