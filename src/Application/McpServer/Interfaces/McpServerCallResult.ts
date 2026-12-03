import type { McpServerContentBlock } from "../Types/McpServerContentBlock";

export interface McpServerCallResult
{
  readonly content: readonly McpServerContentBlock[];
  readonly isError: boolean;
  readonly structuredContent?: Readonly<Record<string, unknown>>;
}
