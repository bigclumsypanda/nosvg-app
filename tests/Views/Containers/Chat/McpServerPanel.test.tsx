// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { McpServerPanel } from "@/Views/Containers/Chat/McpServerPanel";

import { fakeMcpServerController } from "@test/Fakes/FakeMcpServerController";

describe("McpServerPanel", () => {
  it("shows only the call log, opens settings from the gear button and cycles the agent follow mode", async () => {
    const controller = fakeMcpServerController();
    await controller.initialize();
    const onOpenSettings = vi.fn();
    const onModeChange = vi.fn();
    render(<McpServerPanel controller={controller} follow={{ mode: "off", onModeChange }} onUndo={() => undefined} onOpenSettings={onOpenSettings} />);

    expect(screen.getByTestId("mcp-activity-empty")).toBeInTheDocument();
    expect(screen.queryByLabelText("Port")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("mcp-server-settings-button"));
    expect(onOpenSettings).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Follow the agent: Off" }));
    expect(onModeChange).toHaveBeenCalledWith("animated");
  });

  it("logs MCP tool calls with the chat tool card and leaves MCP mode from the header", async () => {
    const bridge = new MockNativeBridge();
    const controller = fakeMcpServerController(bridge);
    await controller.initialize();
    controller.setModeActive(true);
    const scrollIntoView = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
    render(<McpServerPanel controller={controller} onUndo={() => undefined} onOpenSettings={() => undefined} />);
    Object.defineProperty(screen.getByTestId("mcp-activity-scroll"), "scrollHeight", { configurable: true, value: 480 });

    await act(async () => {
      bridge.emitMcpServerRequest({ kind: "callTool", requestId: "mcp-1", name: "get_layer_tree", arguments: {}, clientName: "claude-code" });
      await expect.poll(() => bridge.mcpServerReplies.has("mcp-1")).toBe(true);
    });

    expect(screen.getByTestId("mcp-activity-log")).toHaveTextContent("claude-code");
    expect(screen.getByTestId("tool-card-read")).toHaveAttribute("data-tool-status", "failed");
    expect(screen.getByTestId("mcp-activity-scroll").scrollTop).toBe(480);
    expect(scrollIntoView).not.toHaveBeenCalled();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");

    fireEvent.click(screen.getByTestId("chat-mcp-mode-button"));
    expect(controller.snapshot().modeActive).toBe(false);
  });
});
