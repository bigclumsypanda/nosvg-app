import type { NoSvgReasoningEffort } from "../../Types/NoSvgReasoningEffort";
import type { PiThinkingLevel } from "../Types/PiThinkingLevel";

export class PiThinkingLevelMapper
{
  static fromReasoningEffort(effort: NoSvgReasoningEffort | null | undefined): PiThinkingLevel
  {
    if (effort === null || effort === undefined || effort === "none") {
      return "off";
    }

    return effort;
  }

  static toReasoningEffort(level: PiThinkingLevel): NoSvgReasoningEffort
  {
    return level === "off" ? "none" : level;
  }
}
