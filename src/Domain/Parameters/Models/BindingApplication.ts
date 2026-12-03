import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { StyleDeclarationEditor } from "@/Domain/Transactions/SvgTree/Models/StyleDeclarationEditor";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { ParameterValueInspection } from "../Types/ParameterValueInspection";
import { BindingTransformMiniParser } from "./BindingTransformMiniParser";
import { ParameterBindingValidator } from "./ParameterBindingValidator";
import { ParameterDefinitionValidator } from "./ParameterDefinitionValidator";
import { ParameterValidationError } from "./ParameterValidationError";
import { ParameterValueCoercion } from "./ParameterValueCoercion";

export class BindingApplication
{
  static currentValue(parameter: ParameterDef): unknown
  {
    return parameter.current === undefined ? parameter.default : parameter.current;
  }

  static inspect(artwork: SvgTree, layerId: string, parameter: ParameterDef): ParameterValueInspection
  {
    try {
      ParameterDefinitionValidator.validateDefinition(parameter);
      ParameterBindingValidator.validateBindings(layerId, [parameter], artwork);

      const values = (parameter.bindings ?? [])
        .map((binding) => BindingApplication.readBindingValue(artwork, binding, parameter.kind))
        .filter((value): value is unknown => value !== undefined)
        .map((value) => ParameterValueCoercion.coerce(parameter, value));

      if (values.length === 0) {
        return {
          status: "valid",
          value: ParameterValueCoercion.coerce(parameter, BindingApplication.currentValue(parameter)),
        };
      }

      const first = values[0]!;

      return values.every((value) => Object.is(value, first)) ? { status: "valid", value: first } : { status: "mixed", values };
    } catch (error) {
      return {
        status: "invalid",
        message: error instanceof Error ? error.message : "parameter value is invalid",
      };
    }
  }

  static applyValidated(artwork: SvgTree, layerId: string, parameter: ParameterDef, value: unknown): SvgTree
  {
    let next = artwork;

    for (const binding of parameter.bindings ?? []) {
      const target = ParameterBindingValidator.resolveTarget(next, binding.element);

      if (target === undefined) {
        throw BindingApplication.brokenBindingError(layerId, parameter, binding);
      }

      next = BindingApplication.applyBinding(next, target.path, binding, parameter.kind, value);
    }

    return next;
  }

  private static applyBinding(artwork: SvgTree, path: ChildPath, binding: LayerBinding, kind: ParameterKind, value: unknown): SvgTree
  {
    if (binding.kind === "text") {
      return SvgMutations.setTextContent(artwork, path, String(value));
    }

    if (binding.kind === "transform") {
      return SvgMutations.setAttribute(artwork, path, "transform", BindingTransformMiniParser.update(BindingApplication.getAttributeAt(artwork, path, "transform"), binding.rule!, Number(value)));
    }

    const property = binding.attribute ?? binding.property!;
    const formatted = BindingApplication.formatBindingValue(kind, property, value);

    if (binding.kind === "attribute") {
      return SvgMutations.setAttribute(artwork, path, property, formatted);
    }

    return SvgMutations.setAttribute(artwork, path, "style", StyleDeclarationEditor.update(BindingApplication.getAttributeAt(artwork, path, "style"), property, formatted));
  }

  private static readBindingValue(artwork: SvgTree, binding: LayerBinding, kind: ParameterKind): unknown
  {
    const target = ParameterBindingValidator.resolveTarget(artwork, binding.element);

    if (target === undefined) {
      return undefined;
    }

    if (binding.kind === "text") {
      const text = target.node.children.find((child) => child.kind === "text");

      return text?.kind === "text" ? text.data : undefined;
    }

    if (binding.kind === "transform") {
      return BindingApplication.readTransformValue(SvgNavigation.getAttribute(target.node, "transform"), binding.rule!);
    }

    const property = binding.attribute ?? binding.property!;
    const rawValue = binding.kind === "attribute" ? SvgNavigation.getAttribute(target.node, property) : StyleDeclarationEditor.read(SvgNavigation.getAttribute(target.node, "style"), property);

    if (rawValue === undefined) {
      return undefined;
    }

    if (kind !== "boolean") {
      return rawValue;
    }

    return property === "display" ? rawValue !== "none" : rawValue !== "hidden" && rawValue !== "collapse";
  }

  private static readTransformValue(value: string | undefined, rule: string): number
  {
    const components = BindingTransformMiniParser.parse(value ?? "");
    const component = components.find((entry) => entry.name === BindingTransformMiniParser.name(rule));

    if (component === undefined) {
      return rule.startsWith("scale") ? 1 : 0;
    }

    if (rule === "translate-x" || rule === "scale-x") {
      return component.values[0] ?? 0;
    }

    if (rule === "translate-y" || rule === "scale-y") {
      return component.values[1] ?? component.values[0] ?? 0;
    }

    return component.values[0] ?? 0;
  }

  private static formatBindingValue(kind: ParameterKind, property: string, value: unknown): string
  {
    if (kind === "boolean") {
      const enabled = value === true;
      const isDisplayProperty = property === "display";

      if (isDisplayProperty && enabled) {
        return "inline";
      }

      if (isDisplayProperty) {
        return "none";
      }

      if (enabled) {
        return "visible";
      }

      return "hidden";
    }

    return String(value);
  }

  private static getAttributeAt(artwork: SvgTree, path: ChildPath, name: string): string | undefined
  {
    const node = SvgNavigation.nodeAt(artwork, path);

    return node.kind === "element" ? SvgNavigation.getAttribute(node, name) : undefined;
  }

  private static brokenBindingError(layerId: string, parameter: ParameterDef, binding: LayerBinding): ParameterValidationError
  {
    return new ParameterValidationError("parameter binding target disappeared", [
      {
        location: `layers['${layerId}'].params['${parameter.id}'].bindings`,
        code: "broken_binding",
        message: `binding target '${binding.element}' is missing`,
      },
    ]);
  }
}
