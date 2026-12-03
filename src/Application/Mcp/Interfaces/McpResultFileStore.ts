import type { McpKeptFiles } from "./McpKeptFiles";
import type { McpReceivedFile } from "./McpReceivedFile";

export interface McpResultFileStore
{
  keep(files: readonly McpReceivedFile[]): Promise<McpKeptFiles>;
}
