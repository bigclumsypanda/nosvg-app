import type { ProjectPromptOptions } from "./ProjectPromptOptions";

export interface SystemPromptOptions extends Partial<ProjectPromptOptions>
{
  readonly scoped: boolean;
  readonly chatAttachments?: boolean;
  readonly projectFiles?: boolean;
  readonly inquiries?: boolean;
}
