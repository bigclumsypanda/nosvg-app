import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import { RemoteMcpManager } from "@/Application/Mcp/Models/RemoteMcpManager";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { NativeRuntimeDetector } from "@/Composition/NativeRuntimeDetector";
import { McpNativeFetch } from "@/Infrastructure/Mcp/Models/McpNativeFetch";
import { NativeMcpOAuthInteraction } from "@/Infrastructure/Mcp/Models/NativeMcpOAuthInteraction";
import { ProviderCredentialMcpSecretStore } from "@/Infrastructure/Mcp/Models/ProviderCredentialMcpSecretStore";
import { SdkMcpClientFactory } from "@/Infrastructure/Mcp/Models/SdkMcpClientFactory";

export class McpRuntimeFactory
{
  static create(bridge: NativeBridge): McpServices
  {
    const secretStore = new ProviderCredentialMcpSecretStore(bridge);

    const clientFactory = new SdkMcpClientFactory({
      ...(NativeRuntimeDetector.isTauriWebview() ? { fetch: McpNativeFetch.create(bridge) } : {}),
      oauth: {
        interaction: new NativeMcpOAuthInteraction(bridge),
        secretStore,
      },
    });

    return {
      clientFactory,
      secretStore,
      runtime: new RemoteMcpManager({ clientFactory, secretStore }),
    };
  }
}
