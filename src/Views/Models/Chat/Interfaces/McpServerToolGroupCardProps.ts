import type { LucideIcon } from "lucide-react";

import type { McpServerController } from "../McpServer/McpServerController";

export interface McpServerToolGroupCardProps
{
  readonly controller: McpServerController;
  readonly disabled: ReadonlySet<string>;
  readonly tools: readonly string[];
  readonly testId: string;
  readonly title: string;
  readonly hint: string;
  readonly icon: LucideIcon;
  readonly label: (tool: string) => string;
}
