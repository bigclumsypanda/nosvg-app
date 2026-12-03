import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { ALLOWED_ELEMENTS, FORBIDDEN_ACTIVE_ELEMENTS } from "../Config/SvgAllowlists";
import { SVG_NAMESPACE, XLINK_NAMESPACE } from "../Config/SvgNamespaces";
import type { NormalizeContext } from "../Interfaces/NormalizeContext";
import type { SvgSanitizeError } from "../Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "../Interfaces/SvgSanitizeWarning";
import type { SvgSanitizeLimits } from "../Types/SvgSanitizeLimits";
import { SvgAttributeNormalizer } from "./SvgAttributeNormalizer";
import { SvgReferencePolicy } from "./SvgReferencePolicy";

export class SvgElementNormalizer
{
  private static readonly TEXT_CAPABLE_ELEMENTS: ReadonlySet<string> = new Set([
    "text",
    "tspan",
    "textPath",
    "title",
    "desc",
  ]);

  static normalizeElement(element: SvgElement, isRoot: boolean, limits: SvgSanitizeLimits, warnings: SvgSanitizeWarning[], errors: SvgSanitizeError[], context: NormalizeContext): SvgElement | null
  {
    const location = `<${element.name}>`;

    if (!ALLOWED_ELEMENTS.has(element.name)) {
      if (FORBIDDEN_ACTIVE_ELEMENTS.has(element.name)) {
        warnings.push({
          code: "element.active",
          message: `removed active element <${element.name}>`,
        });
      } else {
        warnings.push({
          code: "element.removed",
          message: `removed unsupported element <${element.name}>`,
        });
      }

      return null;
    }

    // Foreign-namespace trick (nested xmlns redefining the default namespace): drop the whole subtree.
    const xmlns = SvgElementNormalizer.attributeOf(element, "xmlns");

    if (xmlns !== undefined && !isRoot) {
      warnings.push({
        code: "namespace.rejected",
        message: `removed ${location}: redefines the default namespace`,
      });

      return null;
    }

    const attrs: Array<[string, string]> = [];
    const boundedAttrs = element.attrs.length > limits.maxAttributesPerElement ? element.attrs.slice(0, limits.maxAttributesPerElement) : element.attrs;

    if (boundedAttrs.length !== element.attrs.length) {
      warnings.push({
        code: "attribute.removed",
        message: `removed ${location}: too many attributes (kept ${boundedAttrs.length})`,
      });
    }

    for (const [name, value] of boundedAttrs) {
      const kept = SvgAttributeNormalizer.normalizeAttribute(name, value, element.name, isRoot, limits, warnings, errors, context);

      if (kept !== undefined) {
        attrs.push(kept);
      }
    }

    if (isRoot) {
      if (!attrs.some(([name]) => name === "xmlns")) {
        attrs.unshift(["xmlns", SVG_NAMESPACE]);
      }

      if (!attrs.some(([name]) => name === "xmlns:xlink")) {
        attrs.push(["xmlns:xlink", XLINK_NAMESPACE]);
      }
    }

    const children: SvgNode[] = [];
    const textCapable = SvgElementNormalizer.TEXT_CAPABLE_ELEMENTS.has(element.name);

    for (const child of element.children) {
      if (child.kind !== "element") {
        if (child.kind === "text" && !textCapable && /\S/.test(child.data)) {
          continue;
        }

        children.push(child);
        continue;
      }

      const normalized = SvgElementNormalizer.normalizeElement(child, false, limits, warnings, errors, context);

      if (normalized !== null) {
        children.push(normalized);
      }
    }

    return { kind: "element", name: element.name, attrs, children };
  }

  static collectIds(tree: { root: SvgElement }): Set<string>
  {
    const ids = new Set<string>();

    const visit = (node: SvgNode): void => {
      if (node.kind !== "element") {
        return;
      }

      for (const [name, value] of node.attrs) {
        if (name === "id") {
          ids.add(value);
        }
      }

      for (const child of node.children) {
        visit(child);
      }
    };

    visit(tree.root);

    return ids;
  }

  static validateReferences(tree: { root: SvgElement }, ids: Set<string>, warnings: SvgSanitizeWarning[]): void
  {
    const visit = (node: SvgNode): void => {
      if (node.kind !== "element") {
        return;
      }

      for (const [name, value] of node.attrs) {
        const isHref = name === "href" || name === "xlink:href";
        const referenced = isHref || value.trim().startsWith("url(") ? SvgReferencePolicy.localReferenceId(value) : null;

        if (referenced !== null && !ids.has(referenced)) {
          warnings.push({
            code: "reference.missing",
            message: `reference to missing id '#${referenced}' on <${node.name}>`,
          });
        }
      }

      for (const child of node.children) {
        visit(child);
      }
    };

    visit(tree.root);
  }

  private static attributeOf(element: SvgElement, name: string): string | undefined
  {
    for (const [attrName, value] of element.attrs) {
      if (attrName === name) {
        return value;
      }
    }

    return undefined;
  }
}
