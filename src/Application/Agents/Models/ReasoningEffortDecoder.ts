import { NO_SVG_REASONING_EFFORTS } from "../Config/ReasoningEfforts";
import type { NoSvgReasoningEffort } from "../Types/NoSvgReasoningEffort";

export class ReasoningEffortDecoder
{
  static fromUnknown(value: unknown): NoSvgReasoningEffort | null
  {
    if (typeof value !== "string") {
      return null;
    }

    if (!(NO_SVG_REASONING_EFFORTS as readonly string[]).includes(value)) {
      return null;
    }

    return value as NoSvgReasoningEffort;
  }
}
