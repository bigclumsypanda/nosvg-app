import type { AgentSetupStatus } from "./Interfaces/AgentSetupStatus";
import type { AgentSetupTopic } from "./Types/AgentSetupTopic";
import type { AppRailBadge } from "./Types/AppRailBadge";

export class AppRailStatus
{
  static badge(topic: AgentSetupTopic | undefined, status: AgentSetupStatus): AppRailBadge
  {
    switch (topic) {
      case "providers":
        return { kind: "dot", tone: status.readyProviders > 0 ? "ok" : "attention" };

      case "skills":
        return status.skills > 0 ? { kind: "count", value: status.skills } : null;

      case "servers":
        return status.servers > 0 ? { kind: "count", value: status.servers } : null;

      case "mcpMode":
        return status.mcpModeRunning ? { kind: "dot", tone: "ok" } : null;

      default:
        return null;
    }
  }
}
