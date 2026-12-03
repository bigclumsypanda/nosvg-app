import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";

export interface SubscriptionOAuthLoginInput
{
  readonly interaction: PiAuthInteraction;
  readonly loopback: OAuthLoopbackPort;
  readonly fetchImpl: ProviderFetch;
  readonly signal: AbortSignal;
}
