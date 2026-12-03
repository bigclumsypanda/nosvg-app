import type { ProjectSkillResourceSnapshot } from "./ProjectSkillResourceSnapshot";

// Bodies/resources are untrusted instruction data; scripts are never executed.
export interface ProjectSkillSnapshot
{
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly bodyMarkdown: string;
  readonly enabled: boolean;
  readonly position: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly resources: readonly ProjectSkillResourceSnapshot[];
}
