import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { CHAT_ATTACHMENT_TOOL_NAMES, MCP_SERVER_ONLY_TOOL_NAMES, PROJECT_RESOURCE_TOOL_NAMES, SVG_EDITOR_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { EXPERIMENTAL_AGENT_TOOL_NAMES } from "@/Application/Agents/Config/ExperimentalAgentContributions";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { ToolActivityCard } from "@/Views/Containers/Chat/ToolActivityCard";
import { i18n, I18nInitializer } from "@/Views/Translations";

const ALL_TOOL_NAMES = [...SVG_EDITOR_TOOL_NAMES, ...PROJECT_RESOURCE_TOOL_NAMES, ...MCP_SERVER_ONLY_TOOL_NAMES, ...CHAT_ATTACHMENT_TOOL_NAMES, ...EXPERIMENTAL_AGENT_TOOL_NAMES];

function activity(status: ChatToolActivity["status"]): ChatToolActivity
{
  return {
    toolCallId: "call-1",
    toolName: "create_layer",
    kind: "mutation",
    status,
    summary: null,
    detail: null,
    revision: null,
    operationId: null,
    durationMs: null,
    affectedIds: [],
  };
}

describe("ToolActivityCard", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it.each([
    { status: "requested" as const, label: "Creating layer" },
    { status: "running" as const, label: "Creating layer" },
    { status: "failed" as const, label: "Creating layer" },
    { status: "succeeded" as const, label: "Created layer" },
  ])("names a $status call '$label'", ({ status, label }) => {
    render(<ToolActivityCard activity={activity(status)} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("has an in-progress and a finished label for every agent tool", () => {
    const missing = ALL_TOOL_NAMES.flatMap((name) => ["tools", "toolsInProgress"].map((set) => `chat.${set}.${name}`)).filter((key) => !i18n.exists(key, { ns: "editor" }));

    expect(missing).toEqual([]);
  });
});
