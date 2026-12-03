// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import { OfferOptionsTool } from "@/Application/Agents/Tools/Inquiries/OfferOptionsTool";

const CONTEXT = { contextKey: "test", isCurrent: () => true };
const BEANIE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script><circle cx="5" cy="5" r="4" fill="#c33"/></svg>';
const CAP = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="4" fill="#333"/></svg>';

describe("offer_options", () => {
  it("shows sanitized previews and returns the variant the user picked", async () => {
    const inquiries = new AgentInquiries();

    const outcome = OfferOptionsTool.bind(inquiries).handle({
      question: "Which hat?",
      options: [{ label: "Red beanie", svg: BEANIE }, { label: "Cap", description: "Dark, with a short brim", svg: CAP }],
      recommended: 1,
    }, CONTEXT);

    const [open] = inquiries.snapshot();

    expect(open).toMatchObject({ kind: "options", question: "Which hat?", recommended: 0 });
    expect(open?.kind === "options" ? open.options[0]?.svg : "").not.toContain("script");

    inquiries.answer(open?.id ?? "", { kind: "option", index: 1 });

    await expect(outcome).resolves.toMatchObject({ ok: true, data: { answer: "Cap", option: 2 } });
  });

  it("refuses a single variant and a preview that is not a standalone SVG with a viewBox", () => {
    expect(OfferOptionsTool.definition.validate({ question: "?", options: [{ label: "a", svg: CAP }], recommended: 1 }).ok).toBe(false);
    expect(OfferOptionsTool.definition.validate({ question: "?", options: [{ label: "a", svg: CAP }, { label: "b", svg: "<g/>" }], recommended: 1 }).ok).toBe(false);
    expect(OfferOptionsTool.definition.validate({ question: "?", options: [{ label: "a", svg: CAP }, { label: "b", svg: CAP }], recommended: 2 }).ok).toBe(true);
  });
});
