import { useSyncExternalStore } from "react";

import type { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { PiDefaultChatModel } from "@/Application/Providers/Pi/Models/PiDefaultChatModel";
import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

import { usePiProviders } from "../Providers/usePiProviders";

export function useAgentSetupStatus(providerRegistry: PiProviderRegistry, library: AgentLibraryStore, mcpServer: McpServerController): AgentSetupStatus
{
  const { providers } = usePiProviders(providerRegistry);
  useSyncExternalStore((listener) => library.subscribe(listener), () => library.revision);
  const mcpMode = useSyncExternalStore((listener) => mcpServer.subscribe(listener), () => mcpServer.snapshot());
  const ready = providers.filter((provider) => provider.auth.state === "configured");
  const defaultModel = providers.flatMap((provider) => provider.models.filter((model) => PiDefaultChatModel.isDefault(provider, model)))[0] ?? null;

  return {
    readyProviders: ready.length,
    models: ready.reduce((total, provider) => total + provider.models.filter((model) => model.enabled).length, 0),
    defaultModel: defaultModel?.name ?? null,
    skills: library.skills.length,
    servers: library.mcpServers.length,
    serversOnByDefault: library.mcpServers.filter((server) => server.enabled).length,
    mcpModeRunning: mcpMode.status.state === "running",
    mcpModePort: mcpMode.status.state === "running" ? mcpMode.status.port : null,
  };
}
