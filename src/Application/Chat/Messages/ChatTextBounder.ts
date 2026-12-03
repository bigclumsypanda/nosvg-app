import { CHAT_LIMITS } from "../Config/ChatLimits";
import { CHAT_TEXT_RULES } from "../Config/ChatTextRules";

export class ChatTextBounder
{
  private static readonly DATA_URL = new RegExp(CHAT_TEXT_RULES.dataUrlPattern, "g");
  private static readonly BASE64_RUN = new RegExp(CHAT_TEXT_RULES.base64RunPattern, "g");
  private static readonly SVG_TAG_GLOBAL = new RegExp(CHAT_TEXT_RULES.svgTagPattern, "gi");
  private static readonly SVG_TAG_TEST = new RegExp(CHAT_TEXT_RULES.svgTagPattern, "i");

  static clampText(text: string, maxChars: number = CHAT_LIMITS.textMaxChars): string
  {
    const safe = ChatTextBounder.neutralize(text);

    if (safe.length <= maxChars) {
      return safe;
    }

    return `${safe.slice(0, Math.max(0, maxChars - 16))}…[+${safe.length - maxChars + 16}]`;
  }

  static compactToolSummary(raw: string | null): string | null
  {
    if (raw === null) {
      return null;
    }

    const hasSvg = ChatTextBounder.SVG_TAG_TEST.test(raw);
    const safe = ChatTextBounder.neutralize(raw);
    const collapsed = safe.replace(/\s+/g, " ").trim();

    if (collapsed.length === 0) {
      return null;
    }

    if (hasSvg) {
      return null;
    }

    if (collapsed.length <= CHAT_LIMITS.summaryMaxChars) {
      return collapsed;
    }

    return `${collapsed.slice(0, CHAT_LIMITS.summaryMaxChars - 1)}…`;
  }

  static clampToolDetail(detail: string | null): string | null
  {
    if (detail === null) {
      return null;
    }

    const safe = ChatTextBounder.neutralize(detail);
    let collapsed = safe;

    if (ChatTextBounder.SVG_TAG_TEST.test(safe)) {
      collapsed = safe.replace(ChatTextBounder.SVG_TAG_GLOBAL, CHAT_TEXT_RULES.svgMarker);
    }

    if (collapsed.length <= CHAT_LIMITS.detailMaxChars) {
      return collapsed;
    }

    return `${collapsed.slice(0, CHAT_LIMITS.detailMaxChars - 1)}…`;
  }

  static neutralize(text: string): string
  {
    let out = text.replace(ChatTextBounder.DATA_URL, CHAT_TEXT_RULES.imageMarker);
    out = out.replace(ChatTextBounder.BASE64_RUN, (run) => `[+${run.length}]`);

    if (ChatTextBounder.SVG_TAG_TEST.test(out)) {
      out = out.replace(ChatTextBounder.SVG_TAG_GLOBAL, CHAT_TEXT_RULES.svgMarker);
    }

    return out;
  }
}
