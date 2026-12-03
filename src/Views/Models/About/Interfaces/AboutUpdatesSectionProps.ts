import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";

export interface AboutUpdatesSectionProps
{
  readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl">;
  readonly appVersion?: string;
}
