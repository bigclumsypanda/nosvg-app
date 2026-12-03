// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MentionChipText } from "@/Views/Components/Chat/MentionChipText";
import { MentionTextSplitter } from "@/Views/Models/Chat/Mentions/MentionTextSplitter";

describe("MentionTextSplitter", () => {
  it("splits one and multiple directives", () => {
    const parts = MentionTextSplitter.split("a :frame[Hero]{frameId=f1} b :frame[Side]{frameId=f2} c");

    expect(parts.filter((part) => part.kind === "chip")).toHaveLength(2);
    expect(parts[0]).toEqual({ kind: "text", text: "a " });
  });

  it("keeps renamed labels while preserving stable ids", () => {
    const parts = MentionTextSplitter.split(":frame[Old name]{frameId=f1}");

    expect(parts).toEqual([{ kind: "chip", type: "frame", label: "Old name", id: "f1" }]);
  });
});

describe("MentionChipText", () => {
  it("renders human-readable chips without id payloads", () => {
    render(<MentionChipText text="fix :frame[Hero]{frameId=f1} now" />);

    const chip = screen.getByTestId("chat-mention-chip");

    expect(chip).toHaveTextContent("Hero");
    expect(chip).toHaveAttribute("data-mention-id", "f1");
    expect(chip).toHaveClass("align-middle");
    expect(screen.queryByText(/frameId=f1/)).toBeNull();
  });
});
