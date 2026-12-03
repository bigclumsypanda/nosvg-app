import type { McpKeptFile } from "./McpKeptFile";

export interface McpKeptFiles
{
  readonly files: readonly McpKeptFile[];
  readonly problems: readonly string[];
}
