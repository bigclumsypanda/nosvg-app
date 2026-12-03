import type { PiProviderModelSummary } from "../Types/PiProviderModelSummary";
import type { PiProviderSummary } from "../Types/PiProviderSummary";

export class PiDefaultChatModel
{
  static isDefault(provider: PiProviderSummary, model: PiProviderModelSummary): boolean
  {
    return provider.isDefault && model.isDefault && model.enabled;
  }
}
