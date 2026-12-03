import type { ProviderCapabilityState } from "@/Application/Ports/Types/ProviderCapabilityState";
import type { ProviderCapabilityValue } from "@/Application/Ports/Types/ProviderCapabilityValue";

import { MAX_CAPABILITY_NOTES } from "../Config/CapabilityLimits";

export class CapabilityValueNormalizer
{
  static state(value: ProviderCapabilityValue | undefined): ProviderCapabilityState
  {
    if (value === true || value === "yes") {
      return "yes";
    }

    if (value === false || value === "no") {
      return "no";
    }

    return "unknown";
  }

  static limit(value: number | null | undefined): number | null
  {
    if (value === null || value === undefined) {
      return null;
    }

    if (!Number.isSafeInteger(value) || value <= 0) {
      return null;
    }

    return value;
  }

  static notes(notes: readonly string[] | undefined): readonly string[]
  {
    return notes === undefined ? [] : notes.filter((note): note is string => typeof note === "string").slice(0, MAX_CAPABILITY_NOTES);
  }
}
