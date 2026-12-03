import type { ReferenceAdvertisingDecision } from "../Interfaces/ReferenceAdvertisingDecision";

export class ReferenceAdvertisingPolicy
{
  static decide(input: { readonly pinned: boolean | null; readonly isNewChat: boolean; readonly enabled: boolean }): ReferenceAdvertisingDecision
  {
    if (input.pinned !== null) {
      return { advertise: input.pinned, pin: null };
    }

    const advertise = input.isNewChat && input.enabled;

    return { advertise, pin: advertise };
  }
}
