import type { Credential } from "@earendil-works/pi-ai";

import type { PiAuthInteraction } from "../Types/PiAuthInteraction";

export interface PiAuthHelperPort
{
  login(input: PiAuthHelperLoginInput): Promise<Credential>;
  refresh(providerId: string, credential: Credential, signal: AbortSignal): Promise<Credential>;
}

export interface PiAuthHelperLoginInput
{
  readonly providerId: string;
  readonly interaction: PiAuthInteraction;
  readonly signal: AbortSignal;
}
