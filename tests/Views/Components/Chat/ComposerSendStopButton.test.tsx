import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ComposerSendStopButton } from "@/Views/Components/Chat/ComposerSendStopButton";

describe("ComposerSendStopButton", () => {
  it("keeps one element across send and stop so the glyph can morph both ways", () => {
    const onClick = vi.fn();
    const { rerender } = render(<ComposerSendStopButton running={false} disabled={false} label="Send" onClick={onClick} />);
    const send = screen.getByTestId("chat-send");

    expect(send).toHaveAttribute("data-state", "send");

    rerender(<ComposerSendStopButton running disabled={false} label="Stop" onClick={onClick} />);
    const stop = screen.getByTestId("chat-stop");

    expect(stop).toBe(send);
    expect(stop).toHaveAttribute("data-state", "stop");
    expect(stop).toHaveAccessibleName("Stop");

    fireEvent.click(stop);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disables the idle send action when there is nothing to send", () => {
    render(<ComposerSendStopButton running={false} disabled label="Send" onClick={() => undefined} />);

    expect(screen.getByTestId("chat-send")).toBeDisabled();
  });
});
