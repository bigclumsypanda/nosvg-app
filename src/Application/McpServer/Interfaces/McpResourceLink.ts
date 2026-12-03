export interface McpResourceLink
{
  readonly type: "resource_link";
  readonly uri: string;
  readonly name: string;
  readonly mimeType: string;
  readonly description?: string;
}
