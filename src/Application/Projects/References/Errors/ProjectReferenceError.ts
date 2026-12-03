import type { ProjectReferenceIssue } from "../Interfaces/ProjectReferenceIssue";

export class ProjectReferenceError extends Error
{
  readonly issues: readonly ProjectReferenceIssue[];

  constructor(message: string, issues: readonly ProjectReferenceIssue[])
  {
    super(message);
    this.name = "ProjectReferenceError";
    this.issues = issues;
  }
}
