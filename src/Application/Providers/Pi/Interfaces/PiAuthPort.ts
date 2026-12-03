import type { PiAuthLoginRequest } from "../Types/PiAuthLoginRequest";
import type { PiAuthMethod } from "../Types/PiAuthMethod";
import type { PiAuthOutcome } from "../Types/PiAuthOutcome";
import type { PiAuthRefreshOutcome } from "../Types/PiAuthRefreshOutcome";

export interface PiAuthPort
{
  getMethods(providerId: string): Promise<readonly PiAuthMethod[]>;
  login(request: PiAuthLoginRequest): Promise<PiAuthOutcome>;
  logout(providerId: string): Promise<void>;
  refresh(providerId: string, signal?: AbortSignal): Promise<PiAuthRefreshOutcome>;
}
