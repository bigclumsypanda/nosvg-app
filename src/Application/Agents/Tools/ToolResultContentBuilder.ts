import { MODEL_HIDDEN_RESULT_KEYS } from "../Config/ToolResultContentRules";
import type { NoSvgToolContentBlock } from "../Types/NoSvgToolContentBlock";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class ToolResultContentBuilder
{
  static build(outcome: Extract<NoSvgToolOutcome, { ok: true }>): NoSvgToolContentBlock[]
  {
    const content: NoSvgToolContentBlock[] = [];
    const textParts: string[] = [];
    const image = ToolResultContentBuilder.extractImage(outcome.data);

    if (outcome.summary !== undefined) {
      textParts.push(outcome.summary);
    }

    if (outcome.data !== undefined) {
      textParts.push(JSON.stringify(ToolResultContentBuilder.modelPayload(outcome.data)));
    }

    if (textParts.length > 0) {
      content.push({ type: "text", text: textParts.join("\n") });
    }

    if (image !== null) {
      content.push(image);
    }

    return content;
  }

  private static extractImage(data: unknown): NoSvgToolContentBlock | null
  {
    if (typeof data !== "object" || data === null) {
      return null;
    }

    const image = (data as { image?: unknown }).image;

    if (typeof image !== "object" || image === null) {
      return null;
    }

    const { mediaType, dataBase64 } = image as { readonly mediaType?: unknown; readonly dataBase64?: unknown };

    if (typeof mediaType !== "string" || typeof dataBase64 !== "string") {
      return null;
    }

    return { type: "image", mimeType: mediaType, data: dataBase64 };
  }

  private static modelPayload(data: unknown): unknown
  {
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      return data;
    }

    const clone: Record<string, unknown> = { ...(data as Record<string, unknown>) };

    for (const key of MODEL_HIDDEN_RESULT_KEYS) {
      delete clone[key];
    }

    return clone;
  }
}
