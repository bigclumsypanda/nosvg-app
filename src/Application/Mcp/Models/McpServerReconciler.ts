import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import { McpOffer } from "./McpOffer";
import type { McpServerRuntime } from "./McpServerRuntime";

export class McpServerReconciler
{
  static async reconcile(current: readonly McpServerRuntime[], wanted: readonly McpServerConfig[], connect: (config: McpServerConfig) => Promise<McpServerRuntime>): Promise<{
    readonly runtimes: readonly McpServerRuntime[];
    readonly retired: readonly McpServerRuntime[];
    readonly changed: boolean;
  }>
  {
    const previous = new Map(current.map((runtime) => [runtime.config.id, runtime]));

    let changed = wanted.length !== current.length || wanted.some((config, index) => current[index]?.config.id !== config.id);

    const runtimes = await Promise.all(wanted.map(async (config) => {
      const runtime = previous.get(config.id);

      if (runtime !== undefined && McpOffer.sameConnection(runtime.config, config)) {
        changed ||= JSON.stringify(runtime.config) !== JSON.stringify(config);
        runtime.config = config;

        return runtime;
      }

      changed = true;

      return connect(config);
    }));

    const retired = current.filter((runtime) => !runtimes.includes(runtime));

    return { runtimes, retired, changed: changed || retired.length > 0 };
  }
}
