import { describe, expect, it, vi } from "vitest";

import { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";

const QUESTION = { kind: "question" as const, question: "Keep the outline?", options: [{ label: "Yes", description: "" }, { label: "No", description: "" }], recommended: 0 };

describe("AgentInquiries", () => {
  it("holds a question open until the user answers it, then hands the answer to the waiting tool", async () => {
    const inquiries = new AgentInquiries();
    const changed = vi.fn();

    inquiries.subscribe(changed);

    const waiting = inquiries.ask(QUESTION);
    const [open] = inquiries.snapshot();

    expect(open?.kind).toBe("question");
    expect(inquiries.snapshot()).toBe(inquiries.snapshot());
    expect(inquiries.answer(open?.id ?? "", { kind: "option", index: 1 })).toBe(true);
    await expect(waiting).resolves.toEqual({ kind: "option", index: 1 });
    expect(inquiries.snapshot()).toEqual([]);
    expect(changed).toHaveBeenCalledTimes(2);
    expect(inquiries.answer(open?.id ?? "", { kind: "text", text: "late" })).toBe(false);
  });

  it("takes a question away and rejects the wait when the turn is stopped", async () => {
    const inquiries = new AgentInquiries();
    const turn = new AbortController();
    const waiting = inquiries.ask(QUESTION, turn.signal);

    turn.abort();

    await expect(waiting).rejects.toThrow();
    expect(inquiries.snapshot()).toEqual([]);
    await expect(inquiries.ask(QUESTION, turn.signal)).rejects.toThrow();
    expect(inquiries.snapshot()).toEqual([]);
  });
});
