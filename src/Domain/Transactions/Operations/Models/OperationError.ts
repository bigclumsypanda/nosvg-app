import type { ParameterIssue } from "@/Domain/Parameters/Interfaces/ParameterIssue";
import type { DocumentOperation } from "../Types/DocumentOperation";

export class OperationError extends Error
{
  readonly operation: DocumentOperation;
  readonly issues: readonly ParameterIssue[];

  constructor(message: string, operation: DocumentOperation, issues: readonly ParameterIssue[] = [])
  {
    super(message);
    this.name = "OperationError";
    this.operation = operation;
    this.issues = issues;
  }
}
