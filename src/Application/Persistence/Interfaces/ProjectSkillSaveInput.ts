export interface ProjectSkillSaveInput
{
  readonly id: string;
  readonly projectId: string;
  readonly name: string;
  readonly description: string;
  readonly bodyMarkdown: string;
  readonly enabled: boolean;
  readonly position: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
