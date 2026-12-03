import { ALLOWED_ATTRIBUTES, ALLOWED_DATA_ATTRIBUTES, URL_REFERENCE_ATTRIBUTES } from "../Config/SvgAllowlists";
import type { NormalizeContext } from "../Interfaces/NormalizeContext";
import type { SvgSanitizeError } from "../Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "../Interfaces/SvgSanitizeWarning";
import type { SvgSanitizeLimits } from "../Types/SvgSanitizeLimits";
import { SvgCssSanitizer } from "./SvgCssSanitizer";
import { SvgIdNormalizer } from "./SvgIdNormalizer";
import { SvgReferencePolicy } from "./SvgReferencePolicy";

export class SvgAttributeNormalizer
{
  private static valueCap(input: { readonly name: string; readonly value: string; readonly elementName: string; readonly limits: SvgSanitizeLimits }): number
  {
    const { name, value, elementName, limits } = input;
    const isHref = name === "href" || name === "xlink:href";

    if (name === "d" || name === "points") {
      return limits.maxPathDataLength;
    }

    if (isHref && elementName === "image" && SvgReferencePolicy.looksLikeEmbeddedRaster(value)) {
      return limits.maxEmbeddedRasterLength;
    }

    return limits.maxAttributeLength;
  }

  static normalizeAttribute(
    name: string,
    value: string,
    elementName: string,
    isRoot: boolean,
    limits: SvgSanitizeLimits,
    warnings: SvgSanitizeWarning[],
    errors: SvgSanitizeError[],
    context: NormalizeContext,
  ): [string, string] | undefined
  {
    const location = `attribute '${name}' on <${elementName}>`;

    if (/^on[a-z]+$/i.test(name)) {
      warnings.push({ code: "attribute.active", message: `removed event-handler ${location}` });

      return undefined;
    }

    if (value.length > SvgAttributeNormalizer.valueCap({ name, value, elementName, limits })) {
      warnings.push({ code: "attribute.removed", message: `removed ${location}: value too long` });

      return undefined;
    }

    if (/javascript\s*:/i.test(value) || value.includes("\u0000")) {
      warnings.push({ code: "attribute.active", message: `removed ${location}: active value` });

      return undefined;
    }

    if (name.startsWith("data-")) {
      if (!ALLOWED_DATA_ATTRIBUTES.has(name)) {
        return undefined;
      }

      if (name === "data-nosvg-id") {
        const managed = SvgIdNormalizer.managed({ value, location, elementName, warnings, errors, context });

        if (managed === undefined) {
          return undefined;
        }
      }

      return [name, value];
    }

    if (name === "xmlns" || name === "xmlns:xlink") {
      if (!isRoot) {
        warnings.push({ code: "namespace.rejected", message: `removed ${location}` });

        return undefined;
      }

      return [name, value];
    }

    if (!ALLOWED_ATTRIBUTES.has(name)) {
      return undefined;
    }

    if (name === "id") {
      return SvgIdNormalizer.plain({ value, location, elementName, warnings, errors, context });
    }

    if (name === "href" || name === "xlink:href") {
      if (SvgReferencePolicy.isSafeHref(value, elementName)) {
        // data: URIs never carry whitespace: the native gate admits only the stripped alphabet and would reject it.
        return [name, SvgReferencePolicy.normalizeHrefValue(value)];
      }

      warnings.push({
        code: "reference.external",
        message: `removed ${location}: only local '#ref' or embedded data:image allowed`,
      });

      return undefined;
    }

    if (URL_REFERENCE_ATTRIBUTES.has(name)) {
      const trimmed = value.trim();

      if (name === "fill" || name === "stroke") {
        if (!trimmed.includes("url(") || SvgReferencePolicy.isLocalUrlRef(trimmed) || SvgReferencePolicy.isLocalPaintFallback(trimmed)) {
          return [name, value];
        }
      } else if (trimmed === "none" || SvgReferencePolicy.isLocalUrlRef(trimmed)) {
        return [name, value];
      }

      warnings.push({
        code: "reference.external",
        message: `removed ${location}: paint/filter references must be 'none' or url(#local)`,
      });

      return undefined;
    }

    if (name === "style") {
      const { css, dropped } = SvgCssSanitizer.sanitize(value, limits.maxCssValueLength);

      if (dropped > 0) {
        warnings.push({
          code: "css.removed",
          message: `removed ${dropped} unsafe declaration(s) from ${location}`,
        });
      }

      if (css.length === 0) {
        return undefined;
      }

      return [name, css];
    }

    // Reject non-local url() on any attribute (e.g. font-family="url(http://evil/font.woff)") so the preview never fetches remote resources.
    if (SvgReferencePolicy.hasNonLocalUrl(value)) {
      warnings.push({
        code: "reference.external",
        message: `removed ${location}: url() must reference a local '#' fragment`,
      });

      return undefined;
    }

    return [name, value];
  }
}
