export interface ProjectAgentSettingsRecord
{
  readonly projectId: string;
  readonly instructionsMarkdown: string;
  readonly instructionsEnabled: boolean;
  readonly updatedAt: string | null;
}
