import DOMPurify from "dompurify";

import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import { ALLOWED_ATTRIBUTES, ALLOWED_ELEMENTS } from "../Config/SvgAllowlists";
import { SVG_LIMITS } from "../Config/SvgLimits";
import { SVG_NAMESPACE, XLINK_NAMESPACE } from "../Config/SvgNamespaces";
import type { NormalizeContext } from "../Interfaces/NormalizeContext";
import type { SanitizedSvg } from "../Interfaces/SanitizedSvg";
import type { SanitizeOptions } from "../Interfaces/SanitizeOptions";
import type { SvgSanitizeError } from "../Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "../Interfaces/SvgSanitizeWarning";
import { SanitizerUnavailableError } from "./SanitizerUnavailableError";
import { SvgElementNormalizer } from "./SvgElementNormalizer";
import { SvgPreScanner } from "./SvgPreScanner";

export class SvgSanitizer
{
  static sanitize(input: string, options: SanitizeOptions = {}): SanitizedSvg
  {
    if (typeof window === "undefined" || typeof document === "undefined") {
      throw new SanitizerUnavailableError();
    }

    const limits = { ...SVG_LIMITS, ...options.limits };

    // Bound measured in UTF-8 bytes, not UTF-16 code units, so non-ASCII input cannot bypass the limit.
    const inputBytes = new TextEncoder().encode(input).length;

    if (inputBytes > limits.maxInputBytes) {
      return SvgSanitizer.fatal(`input exceeds the ${limits.maxInputBytes} byte limit`);
    }

    const pre = SvgPreScanner.scanBounds(input, limits);

    if (pre.error !== undefined) {
      return SvgSanitizer.fatal(pre.error);
    }

    // Strip the XML prolog: jsdom's XML-mode parse reduces a prolog-carrying document to nothing; the serializer re-emits it.
    const withoutProlog = input.replace(/^\s*<\?xml\s[^>]*\?>\s*/, "");

    // DOMPurify.removed is never a security decision; the second validator decides.
    // KEEP_CONTENT must be true: with false, DOMPurify's XML mode also drops text nodes of allowed elements (breaks <text>/<tspan>).
    const rawActiveWarnings = SvgPreScanner.collectRawActiveWarnings(input);
    const purifyInput = options.fragment ? `<svg xmlns="${SVG_NAMESPACE}">${withoutProlog}</svg>` : withoutProlog;

    const sanitizedByPurify = DOMPurify.sanitize(purifyInput, {
      ALLOWED_TAGS: [...ALLOWED_ELEMENTS],
      ALLOWED_ATTR: [...ALLOWED_ATTRIBUTES],
      // DOMPurify v3 selects XML mode through the media type; there is no XML_MODE config key.
      PARSER_MEDIA_TYPE: "application/xhtml+xml",
      NAMESPACE: SVG_NAMESPACE,
      ALLOWED_NAMESPACES: [SVG_NAMESPACE, XLINK_NAMESPACE],
      KEEP_CONTENT: true,
      ALLOW_DATA_ATTR: true,
      ALLOW_ARIA_ATTR: false,
      ALLOW_UNKNOWN_PROTOCOLS: false,
      WHOLE_DOCUMENT: false,
    });

    const wrapped = sanitizedByPurify;

    if (wrapped.trim().length === 0) {
      return SvgSanitizer.inertEmptyResult(options.fragment ?? false, rawActiveWarnings);
    }

    let tree;

    try {
      tree = SvgTreeParser.parse(wrapped, { maxDepth: limits.maxDepth, maxNodes: limits.maxElements });
    } catch (error) {
      return SvgSanitizer.fatal(`sanitized SVG is not well-formed: ${SvgSanitizer.messageOf(error)}`);
    }

    const warnings = [...rawActiveWarnings];
    const errors: SvgSanitizeError[] = [];

    const context: NormalizeContext = {
      ids: new Map(),
      managedIds: new Map(),
      reserved: new Set([...ElementIdCollector.collectAllElementIds(tree), ...ElementIdCollector.collectAllManagedIds(tree)]),
    };

    const normalizedRoot = SvgElementNormalizer.normalizeElement(tree.root, true, limits, warnings, errors, context);

    if (normalizedRoot === null) {
      return SvgSanitizer.inertEmptyResult(options.fragment ?? false, rawActiveWarnings);
    }

    const normalizedTree = { root: normalizedRoot, trailing: tree.trailing };
    const ids = SvgElementNormalizer.collectIds(normalizedTree);
    SvgElementNormalizer.validateReferences(normalizedTree, ids, warnings);

    const svg = (options.fragment ?? false) ? normalizedRoot.children.map((child) => SvgSerializer.serializeNode(child)).join("") : SvgSerializer.serialize(normalizedTree);

    return { svg, warnings, errors };
  }

  private static inertEmptyResult(fragment: boolean, warnings: SvgSanitizeWarning[]): SanitizedSvg
  {
    if (fragment) {
      return { svg: "", warnings, errors: [] };
    }

    return { svg: `<svg xmlns="${SVG_NAMESPACE}"/>`, warnings, errors: [] };
  }

  private static fatal(message: string): SanitizedSvg
  {
    return { svg: "", warnings: [], errors: [{ message }] };
  }

  private static messageOf(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
