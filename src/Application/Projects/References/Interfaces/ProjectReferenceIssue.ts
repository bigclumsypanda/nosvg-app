import type { ProjectReferenceField } from "../Types/ProjectReferenceField";
import type { ProjectReferenceIssueCode } from "../Types/ProjectReferenceIssueCode";

export interface ProjectReferenceIssue
{
  readonly code: ProjectReferenceIssueCode;
  readonly field: ProjectReferenceField;
}
