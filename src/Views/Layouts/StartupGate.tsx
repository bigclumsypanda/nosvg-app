import { useTranslation } from "react-i18next";

import { StartupService } from "@/Application/Bootstrap/Models/StartupService";
import { Button } from "@/Views/Components/Ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/Views/Components/Ui/card";

import { useStartup } from "@/Views/Hooks/App/useStartup";
import { type StartupGateProps } from "@/Views/Layouts/Bootstrap/Interfaces/StartupGateProps";
import { AppInfoContext } from "@/Views/Providers/AppInfo/app-info-context";

export function StartupGate({ bridge, children }: StartupGateProps)
{
  const { t } = useTranslation();
  const startup = useStartup(bridge);

  if (startup.status === "starting") {
    return (
      <div className="grid h-dvh place-items-center p-6">
        <Card className="w-full max-w-md" data-testid="startup-loading">
          <CardHeader>
            <CardTitle>{t("startup:loading")}</CardTitle>
            <CardDescription>{t("startup:loadingDetail")}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (startup.status === "failed") {
    const error = startup.error;
    const errorMessage = error === undefined ? t("startup:errors.unknown") : t(`startup:errors.${error.code}`, { defaultValue: t("startup:errors.unknown") });

    return (
      <div className="grid h-dvh place-items-center p-6">
        <Card className="w-full max-w-md border-destructive" data-testid="startup-failed">
          <CardHeader>
            <CardTitle>{t("startup:failed")}</CardTitle>
            <CardDescription>{errorMessage}</CardDescription>
          </CardHeader>
          {error?.detail !== undefined && (
            <CardContent>
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                {t("startup:details")}
              </p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
                {error.detail}
              </pre>
            </CardContent>
          )}
          <CardFooter>
            <Button variant="outline" onClick={startup.retry}>
              {t("startup:retry")}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (StartupService.isReady(startup)) {
    return <AppInfoContext.Provider value={startup.appInfo}>{children}</AppInfoContext.Provider>;
  }

  return null;
}
