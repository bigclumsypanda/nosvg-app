import type { ParameterIssue } from "./ParameterIssue";

export interface BrokenParameterBinding extends ParameterIssue
{
  readonly code: "broken_binding";
  readonly layerId: string;
  readonly parameterId: string;
  readonly bindingIndex: number;
  readonly element: string;
}
