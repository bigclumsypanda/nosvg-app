import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import { BindingTransformMiniParser } from "@/Domain/Parameters/Models/BindingTransformMiniParser";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { StyleDeclarationEditor } from "@/Domain/Transactions/SvgTree/Models/StyleDeclarationEditor";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { INHERITED_PRESENTATION_ATTRIBUTES } from "../../Config/InheritedPresentationAttributes";
import { NUMBER_TARGET_FALLBACKS, PLAIN_LENGTH_PATTERN, TRANSFORM_TARGET_RULES } from "../Config/ParameterTargetRules";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import { ParameterColorNormalizer } from "./ParameterColorNormalizer";
import { ParameterDeclarationError } from "./ParameterDeclarationError";

export class ParameterValueReader
{
  static presentation(node: SvgElement, property: string): string | undefined
  {
    return StyleDeclarationEditor.read(SvgNavigation.getAttribute(node, "style"), property) ?? SvgNavigation.getAttribute(node, property)?.trim();
  }

  static effective(element: LocatedElement, property: string): string | undefined
  {
    const own = ParameterValueReader.presentation(element.node, property);

    if (own !== undefined || !INHERITED_PRESENTATION_ATTRIBUTES.has(property)) {
      return own;
    }

    for (const ancestor of [...element.ancestors].reverse()) {
      const inherited = ParameterValueReader.presentation(ancestor, property);

      if (inherited !== undefined) {
        return inherited;
      }
    }

    return undefined;
  }

  static read(kind: ParameterKind, target: string, element: LocatedElement): unknown
  {
    switch (kind) {
      case "color":
        return ParameterValueReader.color(target, element);

      case "opacity":
        return ParameterValueReader.opacity(target, element);

      case "number":
        return ParameterValueReader.number(target, element);

      case "boolean":
        return ParameterValueReader.visible(target, element);

      case "enum":
        return ParameterValueReader.effective(element, target);

      case "text":
        return ParameterValueReader.text(element.node);
    }
  }

  static coerce(kind: ParameterKind, value: unknown): unknown
  {
    if (kind === "color" && typeof value === "string") {
      return ParameterColorNormalizer.normalize(value) ?? value;
    }

    if ((kind === "number" || kind === "opacity") && typeof value === "string") {
      const parsed = ParameterValueReader.parseNumber(value, kind === "opacity");

      return parsed ?? value;
    }

    if (kind === "boolean" && (value === "true" || value === "false")) {
      return value === "true";
    }

    return value;
  }

  private static color(target: string, element: LocatedElement): string
  {
    const raw = ParameterValueReader.effective(element, target);

    if (raw === undefined && target !== "stroke") {
      return "#000000";
    }

    const normalized = raw === undefined ? null : ParameterColorNormalizer.normalize(raw);

    if (raw === undefined) {
      throw new ParameterDeclarationError(`'${element.id}' has no ${target}; set a hex ${target} on that shape in the svg`);
    }

    if (normalized === null) {
      const stroke = target === "fill" && raw === "none" ? ParameterValueReader.effective(element, "stroke") : undefined;
      const strokeColor = stroke === undefined ? null : ParameterColorNormalizer.normalize(stroke);
      const hint = strokeColor === null ? `set a hex ${target} on that shape in the svg` : `it is a line painted by its stroke (${strokeColor}): declare attribute "stroke"`;

      throw new ParameterDeclarationError(`'${element.id}' has ${target}="${raw}", which is not a plain color; ${hint}`);
    }

    return normalized;
  }

  private static opacity(target: string, element: LocatedElement): number
  {
    const raw = ParameterValueReader.presentation(element.node, target);

    if (raw === undefined) {
      return 1;
    }

    const parsed = ParameterValueReader.parseNumber(raw, true);

    if (parsed === null) {
      throw new ParameterDeclarationError(`'${element.id}' has ${target}="${raw}", which is not a number`);
    }

    return Math.min(1, Math.max(0, parsed));
  }

  private static number(target: string, element: LocatedElement): number
  {
    const rules = TRANSFORM_TARGET_RULES.get(target);

    if (rules !== undefined) {
      return ParameterValueReader.transformValue(rules[0] ?? target, element);
    }

    const raw = ParameterValueReader.effective(element, target);

    if (raw === undefined) {
      return NUMBER_TARGET_FALLBACKS.get(target) ?? 0;
    }

    const parsed = ParameterValueReader.parseNumber(raw, target === "offset");

    if (parsed === null) {
      throw new ParameterDeclarationError(`'${element.id}' has ${target}="${raw}"; a number parameter needs a plain number there`);
    }

    return parsed;
  }

  private static transformValue(rule: string, element: LocatedElement): number
  {
    const transform = SvgNavigation.getAttribute(element.node, "transform") ?? "";
    let components: ReturnType<typeof BindingTransformMiniParser.parse>;

    try {
      components = BindingTransformMiniParser.parse(transform);
    } catch {
      throw new ParameterDeclarationError(`'${element.id}' has transform="${transform}"; ${rule} parameters need a transform made only of translate, scale and rotate`);
    }

    const component = components.find((entry) => entry.name === BindingTransformMiniParser.name(rule));

    if (component === undefined) {
      return rule.startsWith("scale") ? 1 : 0;
    }

    if (rule === "translate-y" || rule === "scale-y") {
      return component.values[1] ?? component.values[0] ?? 0;
    }

    return component.values[0] ?? 0;
  }

  private static visible(target: string, element: LocatedElement): boolean
  {
    const raw = ParameterValueReader.effective(element, target);

    if (target === "display") {
      return raw !== "none";
    }

    return raw !== "hidden" && raw !== "collapse";
  }

  private static text(node: SvgElement): string
  {
    return node.children.map((child) => child.kind === "text" ? child.data : "").join("");
  }

  private static parseNumber(raw: string, allowPercent: boolean): number | null
  {
    const trimmed = raw.trim();

    if (allowPercent && trimmed.endsWith("%")) {
      const percent = Number(trimmed.slice(0, -1));

      return Number.isFinite(percent) ? percent / 100 : null;
    }

    const match = PLAIN_LENGTH_PATTERN.exec(trimmed);

    return match === null ? null : Number(match[1]);
  }
}
