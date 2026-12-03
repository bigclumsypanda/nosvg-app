export interface ProjectAgentSettingsSaveInput
{
  readonly projectId: string;
  readonly instructionsMarkdown: string;
  readonly instructionsEnabled: boolean;
  readonly updatedAt: string;
}
