import type { PiAuthMethodId } from "./PiAuthMethodId";

export interface PiAuthMethod
{
  readonly id: PiAuthMethodId;
  readonly label: string;
  readonly isSubscription: boolean;
}
