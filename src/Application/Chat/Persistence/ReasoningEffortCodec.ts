import { ReasoningEffortDecoder } from "@/Application/Agents/Models/ReasoningEffortDecoder";
import type { ReasoningEffort } from "../Types/ReasoningEffort";

export class ReasoningEffortCodec
{
  static from(value: unknown): ReasoningEffort | null
  {
    return ReasoningEffortDecoder.fromUnknown(value);
  }
}
