import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";

export interface AppUpdateIndicatorProps
{
  readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl">;
  readonly className?: string;
}
