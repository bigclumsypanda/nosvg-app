import type { OAuthClientInformationContext, OAuthClientMetadata, OAuthClientProvider, OAuthDiscoveryState, StoredOAuthClientInformation, StoredOAuthTokens } from "@modelcontextprotocol/client";

import { MCP_CLIENT_NAME } from "@/Application/Mcp/Config/McpConfig";
import { McpSignInRequiredError } from "@/Application/Mcp/Models/McpSignInRequiredError";
import type { McpOAuthClientProviderDependencies } from "../Interfaces/McpOAuthClientProviderDependencies";
import { McpSecretKey } from "./McpSecretKey";

export class McpOAuthClientProvider implements OAuthClientProvider
{
  private readonly dependencies: McpOAuthClientProviderDependencies;
  private authorizationCallbackUrl: string | null = null;
  private expectedState: string | null = null;
  private nonInteractiveCalls = 0;

  constructor(dependencies: McpOAuthClientProviderDependencies)
  {
    this.dependencies = dependencies;
  }

  get redirectUrl(): string
  {
    return this.dependencies.session.redirectUrl;
  }

  get clientMetadata(): OAuthClientMetadata
  {
    return {
      redirect_uris: [this.dependencies.session.redirectUrl],
      client_name: MCP_CLIENT_NAME,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  state(): string
  {
    return crypto.randomUUID();
  }

  clientInformation(ctx?: OAuthClientInformationContext): Promise<StoredOAuthClientInformation | undefined>
  {
    return this.readJson<StoredOAuthClientInformation>(this.key("client", ctx));
  }

  saveClientInformation(clientInformation: StoredOAuthClientInformation, ctx?: OAuthClientInformationContext): Promise<void>
  {
    return this.writeJson(this.key("client", ctx), clientInformation);
  }

  tokens(ctx?: OAuthClientInformationContext): Promise<StoredOAuthTokens | undefined>
  {
    return this.readJson<StoredOAuthTokens>(this.key("tokens", ctx));
  }

  saveTokens(tokens: StoredOAuthTokens, ctx?: OAuthClientInformationContext): Promise<void>
  {
    return this.writeJson(this.key("tokens", ctx), tokens);
  }

  discoveryState(): Promise<OAuthDiscoveryState | undefined>
  {
    return this.readJson<OAuthDiscoveryState>(this.key("discovery"));
  }

  saveDiscoveryState(state: OAuthDiscoveryState): Promise<void>
  {
    return this.writeJson(this.key("discovery"), state);
  }

  async withoutInteraction<T>(work: () => Promise<T>): Promise<T>
  {
    this.nonInteractiveCalls += 1;

    try {
      return await work();
    } finally {
      this.nonInteractiveCalls -= 1;
    }
  }

  async redirectToAuthorization(authorizationUrl: URL): Promise<void>
  {
    if (this.nonInteractiveCalls > 0) {
      throw new McpSignInRequiredError();
    }

    this.expectedState = authorizationUrl.searchParams.get("state");
    this.authorizationCallbackUrl = await this.dependencies.session.authorize(authorizationUrl.toString());
  }

  saveCodeVerifier(codeVerifier: string): Promise<void>
  {
    return this.dependencies.secretStore.write(this.key("verifier"), codeVerifier);
  }

  async codeVerifier(): Promise<string>
  {
    const verifier = await this.dependencies.secretStore.read(this.key("verifier"));

    if (verifier === null) {
      throw new Error("no OAuth code verifier is stored for this MCP server");
    }

    return verifier;
  }

  // Checks `state` against the opened authorization URL: the SDK does not, so the CSRF/code-injection defense lives here.
  takeAuthorizationCode(): string | null
  {
    const callbackUrl = this.authorizationCallbackUrl;
    const expectedState = this.expectedState;

    this.authorizationCallbackUrl = null;
    this.expectedState = null;

    if (callbackUrl === null) {
      return null;
    }

    let parsed: URL;

    try {
      parsed = new URL(callbackUrl);
    } catch {
      return null;
    }

    if (parsed.searchParams.get("state") !== expectedState) {
      throw new Error("oauth callback state mismatch");
    }

    return parsed.searchParams.get("code");
  }

  private key(kind: string, ctx?: OAuthClientInformationContext): string
  {
    return McpSecretKey.for(`oauth/${this.dependencies.scope}/${ctx?.issuer ?? "default"}/${kind}`);
  }

  private async readJson<T>(key: string): Promise<T | undefined>
  {
    const raw = await this.dependencies.secretStore.read(key);

    if (raw === null) {
      return undefined;
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }

  private async writeJson(key: string, value: unknown): Promise<void>
  {
    await this.dependencies.secretStore.write(key, JSON.stringify(value));
  }
}
