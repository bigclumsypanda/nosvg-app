export interface McpSchemaProblem
{
  readonly path: string;
  readonly detail: string;
}

export interface McpSchemaSupport
{
  readonly supported: boolean;
  readonly problems: readonly McpSchemaProblem[];
}
