// MCP keys are prefixed: they share the Stronghold vault with provider credentials and must never collide with profile ids.
export class McpSecretKey
{
  static for(reference: string): string
  {
    return `mcp:${reference}`;
  }
}
