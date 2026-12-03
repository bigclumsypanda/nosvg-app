import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

import { PI_MODEL_THINKING_LEVELS } from "../Config/PiReasoningDefaults";

export class ModelsDevReasoningOptions
{
  static levels(value: unknown): readonly PiThinkingLevel[] | null
  {
    if (!Array.isArray(value)) {
      return null;
    }

    const entries = value.filter((entry): entry is Readonly<Record<string, unknown>> => typeof entry === "object" && entry !== null);
    const efforts = entries.find((entry) => entry["type"] === "effort")?.["values"];

    if (!Array.isArray(efforts)) {
      return null;
    }

    const named = new Set<unknown>(efforts.map((effort: unknown) => (effort === "none" ? "off" : effort)));

    if (entries.some((entry) => entry["type"] === "toggle")) {
      named.add("off");
    }

    const levels = PI_MODEL_THINKING_LEVELS.filter((level) => named.has(level));

    return levels.some((level) => level !== "off") ? levels : null;
  }
}
