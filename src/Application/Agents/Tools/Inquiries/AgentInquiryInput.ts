import { AGENT_INQUIRY_LIMITS } from "../../Config/AgentInquiryConfig";
import type { AgentOptionsInquiry } from "../../Interfaces/AgentOptionsInquiry";
import type { AgentQuestionInquiry } from "../../Interfaces/AgentQuestionInquiry";
import type { AgentQuestionOption } from "../../Interfaces/AgentQuestionOption";
import type { AgentInquiryChecked } from "../../Types/AgentInquiryChecked";
import { AgentToolValidation } from "../AgentToolValidation";

export class AgentInquiryInput
{
  static question(input: Record<string, unknown>): AgentInquiryChecked<Omit<AgentQuestionInquiry, "id">>
  {
    const read = AgentInquiryInput.choices(input, AGENT_INQUIRY_LIMITS.options, false);

    return read.ok ? { ok: true, value: { kind: "question", question: read.value.question, options: read.value.options, recommended: read.value.recommended } } : read;
  }

  static options(input: Record<string, unknown>): AgentInquiryChecked<Omit<AgentOptionsInquiry, "id">>
  {
    const read = AgentInquiryInput.choices(input, AGENT_INQUIRY_LIMITS.variants, true);

    if (!read.ok) {
      return read;
    }

    if (read.value.options.length < 2) {
      return { ok: false, error: "options must hold 2 to 4 variants" };
    }

    const options = read.value.options.map((option, index) => ({ ...option, svg: read.value.previews[index] ?? "" }));

    return { ok: true, value: { kind: "options", question: read.value.question, options, recommended: read.value.recommended } };
  }

  private static choices(input: Record<string, unknown>, limit: number, withPreview: boolean): AgentInquiryChecked<{
    readonly question: string;
    readonly options: readonly AgentQuestionOption[];
    readonly previews: readonly string[];
    readonly recommended: number;
  }>
  {
    const question = AgentInquiryInput.text(input["question"], AGENT_INQUIRY_LIMITS.text);
    const options = Array.isArray(input["options"]) ? (input["options"] as unknown[]) : [];
    const recommended = input["recommended"];

    if (question === null) {
      return { ok: false, error: `question must be text of at most ${AGENT_INQUIRY_LIMITS.text} characters` };
    }

    if (options.length === 0 || options.length > limit) {
      return { ok: false, error: `options must hold 1 to ${limit} entries` };
    }

    const read = options.map((option) => AgentInquiryInput.option(option));

    if (read.some((option) => option === null)) {
      return { ok: false, error: `every option needs a label of at most ${AGENT_INQUIRY_LIMITS.label} characters (and an optional description)` };
    }

    const previews = withPreview ? options.map((option) => AgentInquiryInput.preview(option)) : [];

    if (previews.some((preview) => preview === null)) {
      return { ok: false, error: `every option needs svg: a standalone <svg> document with a viewBox, at most ${AGENT_INQUIRY_LIMITS.previewSvg} characters` };
    }

    const recommendedIsValid = Number.isInteger(recommended) && Number(recommended) >= 1 && Number(recommended) <= options.length;

    if (!recommendedIsValid) {
      return { ok: false, error: "recommended must be the number of the option you recommend (1-based)" };
    }

    return {
      ok: true,
      value: {
        question,
        options: read.filter((option) => option !== null),
        previews: previews.filter((preview) => preview !== null),
        recommended: Number(recommended) - 1,
      },
    };
  }

  private static option(value: unknown): AgentQuestionOption | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;
    const label = AgentInquiryInput.text(record["label"], AGENT_INQUIRY_LIMITS.label);
    const description = record["description"] === undefined ? "" : AgentInquiryInput.text(record["description"], AGENT_INQUIRY_LIMITS.description);

    return label === null || description === null ? null : { label, description };
  }

  private static preview(value: unknown): string | null
  {
    const svg = typeof value === "object" && value !== null ? (value as Record<string, unknown>)["svg"] : undefined;

    if (!AgentToolValidation.nonEmptyString(svg) || svg.length > AGENT_INQUIRY_LIMITS.previewSvg) {
      return null;
    }

    const trimmed = svg.trim();

    return /^<svg[\s>]/iu.test(trimmed) && /viewBox\s*=/iu.test(trimmed) ? trimmed : null;
  }

  private static text(value: unknown, max: number): string | null
  {
    if (!AgentToolValidation.nonEmptyString(value)) {
      return null;
    }

    const text = value.trim();

    return text.length <= max ? text : null;
  }
}
