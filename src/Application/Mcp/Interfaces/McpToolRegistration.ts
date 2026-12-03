import type { McpToolDescriptor } from "./McpToolDescriptor";

export interface McpToolRegistration
{
  readonly modelName: string;
  readonly tool: McpToolDescriptor;
}
