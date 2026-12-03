import type { NoSvgAgentStepRecord } from "@/Application/Agents/Interfaces/NoSvgAgentStepRecord";

export class AgentStepRecords
{
  static build(stepText: ReadonlyMap<number, string>, stepToolCalls: ReadonlyMap<number, readonly NoSvgAgentStepRecord["toolCalls"][number][]>): readonly NoSvgAgentStepRecord[]
  {
    const numbers = new Set([...stepText.keys(), ...stepToolCalls.keys()]);

    return [...numbers]
      .sort((left, right) => left - right)
      .map((number) => ({
        stepNumber: number,
        text: stepText.get(number) ?? "",
        toolCalls: stepToolCalls.get(number) ?? [],
      }));
  }
}
