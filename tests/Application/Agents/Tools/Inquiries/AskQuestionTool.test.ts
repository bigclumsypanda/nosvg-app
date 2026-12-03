import { describe, expect, it } from "vitest";

import { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import { AskQuestionTool } from "@/Application/Agents/Tools/Inquiries/AskQuestionTool";

const CONTEXT = { contextKey: "test", isCurrent: () => true };

describe("ask_question", () => {
  it("asks with the recommended answer marked and returns the one the user chose", async () => {
    const inquiries = new AgentInquiries();

    const outcome = AskQuestionTool.bind(inquiries).handle({
      question: "Which style?",
      options: [{ label: "Flat", description: "Solid fills, no gradients" }, { label: "Detailed" }],
      recommended: 2,
    }, CONTEXT);

    const [open] = inquiries.snapshot();

    expect(open).toMatchObject({
      kind: "question",
      question: "Which style?",
      recommended: 1,
      options: [{ label: "Flat", description: "Solid fills, no gradients" }, { label: "Detailed", description: "" }],
    });

    inquiries.answer(open?.id ?? "", { kind: "option", index: 0 });

    await expect(outcome).resolves.toMatchObject({ ok: true, data: { answer: "Flat", option: 1 } });
  });

  it("hands back the user's own words", async () => {
    const inquiries = new AgentInquiries();
    const outcome = AskQuestionTool.bind(inquiries).handle({ question: "Outline?", options: [{ label: "Thicker" }], recommended: 1 }, CONTEXT);

    inquiries.answer(inquiries.snapshot()[0]?.id ?? "", { kind: "text", text: "keep it, but rounder caps" });

    await expect(outcome).resolves.toMatchObject({ ok: true, data: { answer: "keep it, but rounder caps", ownWords: true } });
  });

  it("refuses more than three answers, and a question without the answer it recommends", () => {
    const four = [{ label: "a" }, { label: "b" }, { label: "c" }, { label: "d" }];

    expect(AskQuestionTool.definition.validate({ question: "?", options: four, recommended: 1 }).ok).toBe(false);
    expect(AskQuestionTool.definition.validate({ question: "?", options: [{ label: "a" }, { label: "b" }] }).ok).toBe(false);
    expect(AskQuestionTool.definition.validate({ question: "?", options: [{ label: "a" }], recommended: 2 }).ok).toBe(false);
    expect(AskQuestionTool.definition.validate({ question: "?", options: [{ label: "a" }], recommended: 1 }).ok).toBe(true);
  });
});
