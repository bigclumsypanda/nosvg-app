import type { ParameterIssue } from "../Interfaces/ParameterIssue";

export class ParameterValidationError extends Error
{
  readonly issues: readonly ParameterIssue[];

  constructor(message: string, issues: readonly ParameterIssue[])
  {
    super(issues.length > 0 ? `${message}: ${issues[0]!.message}` : message);
    this.name = "ParameterValidationError";
    this.issues = issues;
  }
}
