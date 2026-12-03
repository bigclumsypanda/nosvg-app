import { ACTIVE_CONTENT_PATTERNS } from "../Config/ActiveContentPatterns";
import { SvgSubtreeRejectedError } from "./SvgSubtreeRejectedError";

export class SanitizerFallback
{
  static rejectActiveContent(xml: string): string
  {
    if (xml.trim().length === 0) {
      throw new SvgSubtreeRejectedError("subtree is empty");
    }

    for (const pattern of ACTIVE_CONTENT_PATTERNS) {
      if (pattern.test(xml)) {
        throw new SvgSubtreeRejectedError("subtree contains active content and was rejected by the built-in sanitizer guard");
      }
    }

    return xml;
  }
}
