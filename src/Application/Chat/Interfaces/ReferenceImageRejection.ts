import type { ReferenceImageIssueCode } from "../Types/ReferenceImageIssueCode";

export interface ReferenceImageRejection
{
  readonly name: string;
  readonly code: ReferenceImageIssueCode;
}
