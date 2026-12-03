import type { RefObject } from "react";

import type { AgentFocusListener } from "@/Application/Agents/Focus/Types/AgentFocusListener";
import type { AgentFollowControl } from "@/Views/Models/Chat/Interfaces/AgentFollowControl";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import type { AgentCanvasCueBus } from "@/Views/Models/Editor/AgentFollow/Models/AgentCanvasCueBus";

export interface AgentFollow
{
  readonly cues: AgentCanvasCueBus;
  readonly onAgentFocus: AgentFocusListener;
  readonly control: AgentFollowControl;
  readonly setActiveChatId: (chatId: string | null) => void;
  readonly mcpServerRef: RefObject<McpServerController | null>;
}
