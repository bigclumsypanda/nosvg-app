import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import type { McpToolBinding } from "../Interfaces/McpToolBinding";
import type { McpServerRuntime } from "./McpServerRuntime";

export class McpOffer
{
  static runtimes(runtimes: readonly McpServerRuntime[], desired: readonly McpServerConfig[]): McpServerRuntime[]
  {
    return runtimes.flatMap((runtime): McpServerRuntime[] => {
      const config = desired.find((candidate) => candidate.id === runtime.config.id);

      if (config === undefined) {
        return [];
      }

      if (!McpOffer.sameConnection(runtime.config, config)) {
        return [{ ...runtime, config, status: "connecting", client: null, tools: [], message: null }];
      }

      return [{ ...runtime, config }];
    });
  }

  static sameConnection(current: McpServerConfig, next: McpServerConfig): boolean
  {
    return current.url === next.url && current.transportPolicy === next.transportPolicy && current.authMode === next.authMode && current.secretRef === next.secretRef
      && current.timeoutMs === next.timeoutMs;
  }

  static guard(binding: McpToolBinding, isOffered: (guarded: McpToolBinding) => boolean): McpToolBinding
  {
    const guarded: McpToolBinding = {
      ...binding,
      call: (args, signal, options) => {
        if (!isOffered(guarded)) {
          return Promise.reject(new Error(`${binding.modelName} is no longer offered: it was switched off in the project's MCP servers, or its server reconnected or disconnected.`));
        }

        return binding.call(args, signal, options);
      },
    };

    return guarded;
  }
}
