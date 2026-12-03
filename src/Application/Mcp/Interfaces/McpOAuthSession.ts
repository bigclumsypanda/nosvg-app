export interface McpOAuthSession
{
  readonly redirectUrl: string;
  authorize(authorizationUrl: string): Promise<string>;
}
