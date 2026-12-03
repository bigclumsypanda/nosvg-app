import type { PiAuthInteraction } from "./PiAuthInteraction";
import type { PiAuthMethodId } from "./PiAuthMethodId";

export interface PiAuthLoginRequest
{
  readonly providerId: string;
  readonly method: PiAuthMethodId;
  readonly interaction: PiAuthInteraction;
  readonly signal: AbortSignal;
}
