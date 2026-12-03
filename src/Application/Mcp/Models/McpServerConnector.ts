import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import type { RemoteMcpManagerDependencies } from "../Interfaces/RemoteMcpManagerDependencies";
import { McpErrorSanitizer } from "./McpErrorSanitizer";
import type { McpServerRuntime } from "./McpServerRuntime";
import { McpSignInRequiredError } from "./McpSignInRequiredError";

// The SDK reports passing stream hiccups as transport errors: confirm with a tool listing before reconnecting.
export class McpServerConnector
{
  private readonly dependencies: RemoteMcpManagerDependencies;
  private readonly checking = new WeakSet<McpServerRuntime>();

  constructor(dependencies: RemoteMcpManagerDependencies)
  {
    this.dependencies = dependencies;
  }

  async connect(config: McpServerConfig, changed: () => void, interactive = true): Promise<McpServerRuntime>
  {
    const runtime: McpServerRuntime = {
      config,
      status: "connecting",
      client: null,
      serverName: null,
      serverVersion: null,
      protocolVersion: null,
      tools: [],
      message: null,
      connectedAt: null,
      nextAttemptAt: null,
    };

    const authToken = await this.resolveToken(config);

    if (config.authMode === "bearer" && authToken === null) {
      runtime.status = "error";
      runtime.message = "auth-failed";

      return runtime;
    }

    try {
      const client = await this.dependencies.clientFactory.connect({ config, authToken, interactive }, {
        onToolsChanged: (tools) => {
          runtime.tools = tools;
          changed();
        },
        onError: () => {
          void this.check(runtime, changed);
        },
        onClosed: () => {
          if (runtime.client !== null) {
            runtime.client = null;
            runtime.status = "reconnecting";
            runtime.message = "connection closed";
            changed();
          }
        },
      });

      runtime.client = client;
      runtime.status = "connected";
      runtime.connectedAt = Date.now();
      runtime.serverName = client.handshake.serverName;
      runtime.serverVersion = client.handshake.serverVersion;
      runtime.protocolVersion = client.handshake.protocolVersion;
      runtime.tools = await client.listTools();
    } catch (error) {
      runtime.status = McpServerConnector.retryable(error) ? "reconnecting" : "error";
      runtime.message = McpErrorSanitizer.message(error, [authToken]);
    }

    return runtime;
  }

  async reloadTools(runtime: McpServerRuntime): Promise<void>
  {
    if (runtime.status !== "connected" || runtime.client === null) {
      return;
    }

    try {
      runtime.tools = await runtime.client.listTools();
    } catch (error) {
      const authToken = await this.resolveToken(runtime.config);

      runtime.status = McpServerConnector.retryable(error) ? "reconnecting" : "error";
      runtime.message = McpErrorSanitizer.message(error, [authToken]);
    }
  }

  static async close(runtimes: readonly McpServerRuntime[]): Promise<void>
  {
    await Promise.all(runtimes.map((runtime) => McpServerConnector.closeOne(runtime)));
  }

  private async check(runtime: McpServerRuntime, changed: () => void): Promise<void>
  {
    if (runtime.status !== "connected" || this.checking.has(runtime)) {
      return;
    }

    this.checking.add(runtime);

    try {
      await this.reloadTools(runtime);
    } finally {
      this.checking.delete(runtime);
    }

    changed();
  }

  private static retryable(error: unknown): boolean
  {
    return !(error instanceof McpSignInRequiredError) && !(error instanceof Error && error.message === "oauth-requires-helper");
  }

  private async resolveToken(config: McpServerConfig): Promise<string | null>
  {
    if (config.authMode !== "bearer" || config.secretRef === null) {
      return null;
    }

    return this.dependencies.secretStore.read(config.secretRef);
  }

  private static async closeOne(runtime: McpServerRuntime): Promise<void>
  {
    const client = runtime.client;

    runtime.client = null;
    runtime.status = "disconnected";

    if (client === null) {
      return;
    }

    try {
      await client.close();
    } catch {
    }
  }
}
