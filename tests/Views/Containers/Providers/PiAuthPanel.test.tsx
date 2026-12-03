// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PiAuthPanel } from "@/Views/Containers/Providers/PiAuthPanel";
import type { PiAuthSessionSnapshot } from "@/Views/Models/Providers/Interfaces/PiAuthSessionSnapshot";
import { I18nInitializer } from "@/Views/Translations";

function renderPanel(snapshot: PiAuthSessionSnapshot)
{
  I18nInitializer.setup("en");
  const onClose = vi.fn();
  const onSubmit = vi.fn();

  render(<PiAuthPanel snapshot={snapshot} onClose={onClose} onSubmit={onSubmit} />);

  return { onClose, onSubmit };
}

describe("PiAuthPanel", () => {
  it("takes an API key inline, without a dialog", () => {
    const { onSubmit } = renderPanel({ status: "running", events: [], prompt: { type: "secret", message: "Enter Test API key" }, outcome: null });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Enter Test API key"), { target: { value: "sk-test" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledWith("sk-test");
  });

  it("cancels a running login", () => {
    const { onClose } = renderPanel({ status: "running", events: [], prompt: null, outcome: null });

    expect(screen.getByRole("status")).toHaveTextContent("Waiting for the provider…");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows a failed login with a way to close it", () => {
    const { onClose } = renderPanel({ status: "failed", events: [], prompt: null, outcome: { status: "failed", category: "network", message: "Offline." } });

    expect(screen.getByRole("alert")).toHaveTextContent("Offline.");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledOnce();
  });
});
