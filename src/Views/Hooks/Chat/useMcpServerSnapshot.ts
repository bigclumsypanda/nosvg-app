import { useSyncExternalStore } from "react";

import type { McpServerActivityEntry } from "@/Views/Models/Chat/Interfaces/McpServerActivityEntry";
import type { McpServerControllerSnapshot } from "@/Views/Models/Chat/Interfaces/McpServerControllerSnapshot";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

export function useMcpServerSnapshot(controller: McpServerController): McpServerControllerSnapshot
{
  return useSyncExternalStore((listener) => controller.subscribe(listener), () => controller.snapshot());
}

export function useMcpServerActivity(controller: McpServerController): readonly McpServerActivityEntry[]
{
  return useSyncExternalStore((listener) => controller.log.subscribe(listener), () => controller.log.snapshot());
}
