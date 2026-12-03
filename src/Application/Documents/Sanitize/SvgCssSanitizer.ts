import { ALLOWED_CSS_PROPERTIES } from "../Config/SvgAllowlists";

export class SvgCssSanitizer
{
  static sanitize(value: string, maxValueLength: number): { css: string; dropped: number }
  {
    const kept: string[] = [];
    let dropped = 0;

    for (const declaration of value.split(";")) {
      const colon = declaration.indexOf(":");

      if (colon < 0) {
        dropped += 1;
        continue;
      }

      const property = declaration.slice(0, colon).trim().toLowerCase();
      const cssValue = declaration.slice(colon + 1).trim();

      if (property.length === 0 || cssValue.length === 0) {
        dropped += 1;
        continue;
      }

      if (!ALLOWED_CSS_PROPERTIES.has(property)) {
        dropped += 1;
        continue;
      }

      if (
        cssValue.length > maxValueLength
        || /url\s*\(|expression\s*\(|@import|-moz-binding|javascript\s*:/i.test(cssValue)
      ) {
        dropped += 1;
        continue;
      }

      kept.push(`${property}: ${cssValue}`);
    }

    return { css: kept.join("; "), dropped };
  }
}
