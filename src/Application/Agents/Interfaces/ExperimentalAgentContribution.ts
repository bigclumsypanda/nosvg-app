import type { ExperimentalToolSetContext } from "../Types/ExperimentalToolSetContext";
import type { NoSvgBoundTool } from "./NoSvgBoundTool";

export interface ExperimentalAgentContribution
{
  readonly toolNames: readonly string[];
  readonly instructions: string | null;
  readonly createTools: (context: ExperimentalToolSetContext) => readonly NoSvgBoundTool[];
}
