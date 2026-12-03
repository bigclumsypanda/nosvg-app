import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import { AgentInquiryPanel } from "@/Views/Containers/Chat/AgentInquiryPanel";

const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

describe("AgentInquiryPanel", () => {
  it("shows the assistant's question above the composer and answers it with the button chosen", async () => {
    const inquiries = new AgentInquiries();

    render(<AgentInquiryPanel inquiries={inquiries} />);

    let waiting: Promise<unknown> = Promise.resolve();

    act(() => {
      waiting = inquiries.ask({ kind: "question", question: "Which style?", options: [{ label: "Flat", description: "Solid fills" }, { label: "Detailed", description: "" }], recommended: 1 });
    });

    expect(screen.getByText("Which style?")).toBeInTheDocument();
    expect(screen.getByTestId("agent-question-option-2")).toHaveTextContent("Recommended");

    fireEvent.click(screen.getByTestId("agent-question-option-1"));

    await expect(waiting).resolves.toEqual({ kind: "option", index: 0 });
    expect(screen.queryByTestId("agent-inquiry-panel")).not.toBeInTheDocument();
  });

  it("draws each variant's preview as an image and leaves the choice to the assistant on request", async () => {
    const inquiries = new AgentInquiries();

    render(<AgentInquiryPanel inquiries={inquiries} />);

    let waiting: Promise<unknown> = Promise.resolve();

    act(() => {
      waiting = inquiries.ask({
        kind: "options",
        question: "Which hat?",
        options: [{ label: "Beanie", description: "", svg: SQUARE }, { label: "Cap", description: "", svg: SQUARE }],
        recommended: 0,
      });
    });

    expect(screen.getByRole("img", { name: "Cap" }).getAttribute("src")).toMatch(/^data:image\/svg\+xml/u);

    fireEvent.click(screen.getByTestId("agent-options-delegate"));

    await expect(waiting).resolves.toEqual({ kind: "delegate" });
  });
});
