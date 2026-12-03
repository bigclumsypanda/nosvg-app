import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";

import { WorkspaceNameError } from "./WorkspaceNameError";

export class WorkspaceNameValidator
{
  static validate(name: string): readonly string[]
  {
    const trimmed = name.trim();

    if (trimmed.length === 0) {
      return ["name must be non-empty"];
    }

    if (trimmed.length > PROJECT_LIMITS.maxNameLength) {
      return [`name must be at most ${PROJECT_LIMITS.maxNameLength} characters`];
    }

    return [];
  }

  static assertValid(name: string, kind: string): string
  {
    const trimmed = name.trim();
    const issues = WorkspaceNameValidator.validate(name);

    if (issues.length > 0) {
      throw new WorkspaceNameError(`invalid ${kind} name: ${issues.join("; ")}`);
    }

    return trimmed;
  }
}
