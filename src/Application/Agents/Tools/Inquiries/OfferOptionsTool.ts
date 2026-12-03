import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";

import { AGENT_INQUIRY_LIMITS } from "../../Config/AgentInquiryConfig";
import type { AgentOptionsInquiry } from "../../Interfaces/AgentOptionsInquiry";
import type { NoSvgBoundTool } from "../../Interfaces/NoSvgBoundTool";
import type { AgentInquiries } from "../../Models/AgentInquiries";
import type { AgentInquiryChecked } from "../../Types/AgentInquiryChecked";
import { AgentToolValidation } from "../AgentToolValidation";
import { AgentInquiryInput } from "./AgentInquiryInput";
import { AskQuestionTool } from "./AskQuestionTool";

export class OfferOptionsTool
{
  static readonly definition = AgentToolValidation.defineReadTool({
    name: "offer_options",
    description:
      "Show the user 2 to 4 visual variants to pick from and wait: each a label, an optional sentence and a small standalone SVG preview of just what differs. Use it when the user asks for options or is unsure, or an open visible design choice would redo the work if guessed wrong. The user may pick one, answer in words or leave it to you; then draw the pick in the document.",
    inputSchema: AgentToolValidation.objectSchema({
      question: { type: "string", description: "What the user is choosing, one short line (e.g. `Which hat should the character wear?`)." },
      options: {
        type: "array",
        minItems: 2,
        maxItems: AGENT_INQUIRY_LIMITS.variants,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["label", "svg"],
          properties: {
            label: { type: "string", description: "A short name, a few words (e.g. `Red beanie`)." },
            description: { type: "string", description: "Optional: what sets it apart, one sentence." },
            svg: { type: "string", description: "A standalone <svg> with a viewBox previewing this variant: flat shapes, no scripts, images or external references." },
          },
        },
      },
      recommended: { type: "integer", minimum: 1, maximum: AGENT_INQUIRY_LIMITS.variants, description: "The number (1-based) of the variant you recommend; the user sees it marked." },
    }, ["question", "options", "recommended"]),
    validateFields: (input) => {
      const checked = AgentInquiryInput.options(input);

      return checked.ok ? null : checked.error;
    },
  });

  static bind(inquiries: AgentInquiries): NoSvgBoundTool
  {
    return {
      ...OfferOptionsTool.definition,
      handle: async (input, context) => {
        const read = AgentInquiryInput.options(input);
        const checked = read.ok ? OfferOptionsTool.sanitized(read.value) : read;

        if (!checked.ok) {
          return { ok: false, error: checked.error };
        }

        if (!context.isCurrent()) {
          return { ok: false, error: "agent context changed; result discarded" };
        }

        const answer = await inquiries.ask(checked.value, context.signal);

        return AskQuestionTool.outcome(checked.value.options, answer);
      },
    };
  }

  private static sanitized(offer: Omit<AgentOptionsInquiry, "id">): AgentInquiryChecked<Omit<AgentOptionsInquiry, "id">>
  {
    const options = [];

    for (const [index, option] of offer.options.entries()) {
      const result = SvgSanitizer.sanitize(option.svg);

      if (result.errors.length > 0 || result.svg.trim() === "") {
        return { ok: false, error: `options[${index}].svg was rejected: ${result.errors.map((error) => error.message).join("; ") || "nothing drawable is left"}` };
      }

      options.push({ ...option, svg: result.svg });
    }

    return { ok: true, value: { ...offer, options } };
  }
}
