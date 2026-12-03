export class McpSignInRequiredError extends Error
{
  constructor()
  {
    super("This MCP server needs you to sign in again; NoSVG does not start a sign-in on its own. Reconnect it in Project → MCP servers.");
    this.name = "McpSignInRequiredError";
  }
}
