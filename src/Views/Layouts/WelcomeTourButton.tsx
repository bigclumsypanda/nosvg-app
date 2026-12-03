import { Signpost } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { useWelcomeTour } from "@/Views/Providers/WelcomeTour/welcome-tour-context";

export function WelcomeTourButton()
{
  const { t } = useTranslation();
  const tour = useWelcomeTour();

  if (tour === null) {
    return null;
  }

  return (
    <Button aria-label={t("app:help.welcomeTour")} className="size-8" data-testid="title-bar-tour" size="icon" title={t("app:help.welcomeTour")} type="button" variant="ghost" onClick={tour.open}>
      <Signpost aria-hidden="true" />
    </Button>
  );
}
