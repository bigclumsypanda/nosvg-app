import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";
import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import { NUMERIC_ATTRIBUTE_NAMES, TEXT_ELEMENTS } from "@/Domain/Parameters/Config/ParameterAttributeSets";
import { PARAMETER_STYLE_PROPERTIES } from "@/Domain/Parameters/Config/ParameterSchema";
import { StyleDeclarationEditor } from "@/Domain/Transactions/SvgTree/Models/StyleDeclarationEditor";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { DEFAULT_TARGET_BY_ELEMENT, DEFAULT_TARGET_BY_KIND, NON_PAINTED_ELEMENTS, TARGET_ALIASES, TARGET_ONLY_ON, TARGETS_BY_KIND, TRANSFORM_TARGET_RULES } from "../Config/ParameterTargetRules";
import type { BindingPlan } from "../Interfaces/BindingPlan";
import type { BindingPlanRequest } from "../Interfaces/BindingPlanRequest";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import { ParameterDeclarationError } from "./ParameterDeclarationError";
import { ParameterValueReader } from "./ParameterValueReader";

export class ParameterBindingPlanner
{
  static plan(request: BindingPlanRequest): BindingPlan
  {
    const target = ParameterBindingPlanner.target(request);
    const explicit = ParameterBindingPlanner.explicitBindings(request);

    return {
      target,
      bindings: explicit ?? request.elements.flatMap((element) => ParameterBindingPlanner.bindingsFor(request.kind, target, element)),
    };
  }

  private static explicitBindings(request: BindingPlanRequest): readonly LayerBinding[] | null
  {
    const raw = request.record["bindings"];

    if (!Array.isArray(raw) || raw.length === 0 || request.record["element"] !== undefined || request.record["elements"] !== undefined) {
      return null;
    }

    const layerId = request.elements.find((element) => element.isLayerRoot)?.id;

    return raw.map((entry: unknown) => {
      const binding = (typeof entry === "object" && entry !== null ? entry : {}) as Partial<LayerBinding>;
      const element = binding.element === "self" && layerId !== undefined ? layerId : binding.element;

      return {
        kind: binding.kind ?? "attribute",
        element: element ?? "",
        ...(binding.attribute === undefined ? {} : { attribute: binding.attribute }),
        ...(binding.property === undefined ? {} : { property: binding.property }),
        ...(binding.rule === undefined ? {} : { rule: binding.rule }),
      };
    });
  }

  private static target(request: BindingPlanRequest): string
  {
    const { kind, record } = request;

    if (kind === "text") {
      return "text";
    }

    const requested = ParameterBindingPlanner.requestedTarget(record);
    const implied = ParameterBindingPlanner.impliedTarget(request);
    const target = requested === undefined ? implied : TARGET_ALIASES.get(requested) ?? requested;
    const allowed = TARGETS_BY_KIND[kind];

    if (target === undefined) {
      throw new ParameterDeclarationError(`${kind} parameters need an attribute: one of ${[...allowed].join(", ")}`);
    }

    if (!allowed.has(target)) {
      throw new ParameterDeclarationError(`attribute '${target}' does not fit ${kind} parameters; use one of ${[...allowed].join(", ")}`);
    }

    return target;
  }

  private static impliedTarget(request: BindingPlanRequest): string | undefined
  {
    const element = request.elements[0];
    const byElement = element === undefined ? undefined : DEFAULT_TARGET_BY_ELEMENT[request.kind]?.get(element.node.name);

    if (byElement !== undefined || element === undefined || request.kind !== "color") {
      return byElement ?? DEFAULT_TARGET_BY_KIND[request.kind];
    }

    const hasOwnFill = ParameterValueReader.effective(element, "fill") !== undefined;
    const hasStroke = ParameterValueReader.effective(element, "stroke") !== undefined;

    return !hasOwnFill && hasStroke ? "stroke" : "fill";
  }

  private static requestedTarget(record: Readonly<Record<string, unknown>>): string | undefined
  {
    const direct = record["attribute"] ?? record["property"];

    if (typeof direct === "string" && direct !== "") {
      return direct;
    }

    const first: unknown = Array.isArray(record["bindings"]) ? record["bindings"][0] : undefined;

    if (typeof first !== "object" || first === null) {
      return undefined;
    }

    const binding = first as Partial<LayerBinding>;
    const fromBinding = binding.attribute ?? binding.property ?? binding.rule;

    return typeof fromBinding === "string" ? fromBinding : undefined;
  }

  private static bindingsFor(kind: ParameterKind, target: string, element: LocatedElement): readonly LayerBinding[]
  {
    if (kind === "text") {
      if (!TEXT_ELEMENTS.has(element.node.name)) {
        throw new ParameterDeclarationError(`text parameters bind to a <text> or <tspan> element, but '${element.id}' is <${element.node.name}>`);
      }

      return [{ kind: "text", element: element.id }];
    }

    const rules = TRANSFORM_TARGET_RULES.get(target);

    if (rules !== undefined) {
      return ParameterBindingPlanner.transformBindings(target, rules, element);
    }

    ParameterBindingPlanner.assertMeaningful(target, element);

    return [ParameterBindingPlanner.propertyBinding(target, element)];
  }

  private static assertMeaningful(target: string, element: LocatedElement): void
  {
    const name = element.node.name;
    const onlyOn = TARGET_ONLY_ON.get(target);

    if (onlyOn !== undefined && !onlyOn.has(name)) {
      throw new ParameterDeclarationError(`${target} only works on <${[...onlyOn].join(">, <")}>, but '${element.id}' is <${name}>`);
    }

    if (onlyOn === undefined && NON_PAINTED_ELEMENTS.has(name)) {
      const suggestion = [...TARGET_ONLY_ON.entries()].filter(([, elements]) => elements.has(name)).map(([candidate]) => candidate);

      throw new ParameterDeclarationError(`${target} does nothing on <${name}> '${element.id}'${suggestion.length > 0 ? `; use attribute ${suggestion.join(" or ")}` : ""}`);
    }
  }

  private static transformBindings(target: string, rules: readonly string[], element: LocatedElement): readonly LayerBinding[]
  {
    // Dragging writes the editor's matrix onto layer roots, which would erase a declarative transform.
    if (element.isLayerRoot) {
      throw new ParameterDeclarationError(`${target} cannot bind to the layer itself; wrap the shapes in an inner <g id="..."> and bind to that id`);
    }

    return rules.map((rule) => ({ kind: "transform", element: element.id, rule }));
  }

  private static propertyBinding(target: string, element: LocatedElement): LayerBinding
  {
    const declaredInStyle = StyleDeclarationEditor.read(SvgNavigation.getAttribute(element.node, "style"), target) !== undefined;

    if (!declaredInStyle) {
      return { kind: "attribute", element: element.id, attribute: target };
    }

    if (NUMERIC_ATTRIBUTE_NAMES.has(target) || !PARAMETER_STYLE_PROPERTIES.has(target)) {
      throw new ParameterDeclarationError(`'${element.id}' sets ${target} inside style; write it as a ${target}="..." attribute instead`);
    }

    return { kind: "style", element: element.id, property: target };
  }
}
