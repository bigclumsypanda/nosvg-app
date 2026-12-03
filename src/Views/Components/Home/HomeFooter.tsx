import { useTranslation } from "react-i18next";

import { LEGAL_COPYRIGHT_HOLDER, LEGAL_COPYRIGHT_YEAR } from "@/Views/Models/Legal/LegalDocuments";

export function HomeFooter({
  onOpenLicense,
}: {
  readonly onOpenLicense: () => void;
})
{
  const { t } = useTranslation("home");

  return (
    <footer className="flex shrink-0 items-center justify-center gap-1.5 border-t px-4 py-2 text-xs text-muted-foreground" data-testid="home-footer">
      <span>{t("footer.copyright", { year: LEGAL_COPYRIGHT_YEAR, holder: LEGAL_COPYRIGHT_HOLDER })}</span>
      <span aria-hidden="true">{" · "}</span>
      <button className="underline-offset-4 hover:text-foreground hover:underline" type="button" onClick={onOpenLicense}>
        {t("footer.license")}
      </button>
    </footer>
  );
}
