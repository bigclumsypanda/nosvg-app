import type { ParameterIssue } from "../Interfaces/ParameterIssue";

export class ParameterIssueFactory
{
  static create(location: string, message: string, code: ParameterIssue["code"] = "invalid_definition"): ParameterIssue
  {
    return { location, code, message };
  }
}
