import type { Credential } from "@earendil-works/pi-ai";

import type { SubscriptionOAuthLoginInput } from "../Types/SubscriptionOAuthLoginInput";

export interface SubscriptionOAuthStrategy
{
  login(input: SubscriptionOAuthLoginInput): Promise<Credential>;
}
