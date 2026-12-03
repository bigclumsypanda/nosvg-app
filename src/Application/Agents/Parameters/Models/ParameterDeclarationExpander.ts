import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";
import type { ParameterConstraints } from "@/Domain/Document/Interfaces/ParameterConstraints";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import { PARAMETER_ID_PATTERN } from "@/Domain/Parameters/Config/ParameterAttributeSets";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import { ParameterDefinitionValidator } from "@/Domain/Parameters/Models/ParameterDefinitionValidator";
import { ParameterValidationError } from "@/Domain/Parameters/Models/ParameterValidationError";

import { PARAMETER_KINDS, PARAMETER_NAME_MAX_LENGTH } from "../Config/ParameterTargetRules";
import type { ExpandedParameter } from "../Interfaces/ExpandedParameter";
import type { ExpansionContext } from "../Interfaces/ExpansionContext";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import type { ParameterExpansion } from "../Interfaces/ParameterExpansion";
import type { ParameterExpansionRequest } from "../Interfaces/ParameterExpansionRequest";
import { LayerElementLocator } from "./LayerElementLocator";
import { ParameterBindingPlanner } from "./ParameterBindingPlanner";
import { ParameterDeclarationError } from "./ParameterDeclarationError";
import { ParameterPivotLocator } from "./ParameterPivotLocator";
import { ParameterRangeDeriver } from "./ParameterRangeDeriver";
import { ParameterValueReader } from "./ParameterValueReader";

export class ParameterDeclarationExpander
{
  static expand(request: ParameterExpansionRequest): ParameterExpansion
  {
    const parameters: ParameterDef[] = [];
    const edits: ExpandedParameter["edits"][number][] = [];
    const problems: string[] = [];
    const usedIds = new Map(request.takenIds);

    for (const [index, entry] of request.entries.entries()) {
      const record = ParameterDeclarationExpander.record(entry);
      const label = typeof record["id"] === "string" ? record["id"] : `parameters[${index}]`;

      try {
        const expanded = ParameterDeclarationExpander.expandOne(record, request, { usedIds, accepted: parameters });

        parameters.push(expanded.parameter);
        edits.push(...expanded.edits);
        usedIds.set(expanded.parameter.id, request.layerId);
      } catch (error) {
        if (!(error instanceof ParameterDeclarationError)) {
          throw error;
        }

        problems.push(`parameter '${label}' was not added: ${error.message}`);
      }
    }

    return { parameters, edits, problems };
  }

  private static expandOne(record: Record<string, unknown>, request: ParameterExpansionRequest, context: ExpansionContext): ExpandedParameter
  {
    const { usedIds, accepted } = context;
    const id = ParameterDeclarationExpander.id(record, usedIds);
    const kind = ParameterDeclarationExpander.kind(record);
    const elements = ParameterDeclarationExpander.elements(record, request);
    const plan = ParameterBindingPlanner.plan({ kind, record, elements });
    const firstElement = elements[0]!;
    const defaultValue = record["default"] === undefined ? ParameterValueReader.read(kind, plan.target, firstElement) : ParameterValueReader.coerce(kind, record["default"]);
    const constraints = ParameterDeclarationExpander.constraints({ kind, target: plan.target, record, value: defaultValue });

    const parameter: ParameterDef = {
      id,
      name: ParameterDeclarationExpander.name(record, id),
      kind,
      default: constraints?.options !== undefined && defaultValue === undefined ? constraints.options[0] : defaultValue,
      bindings: plan.bindings,
      ...(constraints === undefined ? {} : { constraints }),
    };

    ParameterDeclarationExpander.assertValid(parameter, request);
    ParameterDeclarationExpander.assertDistinct(parameter, accepted);

    const edits = elements.map((element) => ParameterPivotLocator.edit(plan.target, element, record["pivot"])).filter((edit) => edit !== null);

    return { parameter, edits };
  }

  private static id(record: Record<string, unknown>, usedIds: ReadonlyMap<string, string>): string
  {
    const id = record["id"];

    if (typeof id !== "string" || !PARAMETER_ID_PATTERN.test(id)) {
      throw new ParameterDeclarationError("id must be a short slug such as door-color");
    }

    const owner = usedIds.get(id);

    if (owner !== undefined) {
      throw new ParameterDeclarationError(`id '${id}' is already used by layer '${owner}'; parameter ids are unique in the frame, prefix them with the object name`);
    }

    return id;
  }

  private static kind(record: Record<string, unknown>): ParameterKind
  {
    const kind = PARAMETER_KINDS.find((candidate) => candidate === record["kind"]);

    if (kind === undefined) {
      throw new ParameterDeclarationError(`kind must be one of ${PARAMETER_KINDS.join(", ")}`);
    }

    return kind;
  }

  private static name(record: Record<string, unknown>, id: string): string
  {
    const name = record["name"];

    return typeof name === "string" && name.trim() !== "" ? name.trim().slice(0, PARAMETER_NAME_MAX_LENGTH) : id;
  }

  private static elements(record: Record<string, unknown>, request: ParameterExpansionRequest): readonly LocatedElement[]
  {
    const raw = record["element"] ?? record["elements"];
    const references = (Array.isArray(raw) ? raw : [raw]).filter((reference): reference is string => typeof reference === "string" && reference !== "");
    const explicitBindings = Array.isArray(record["bindings"]) ? record["bindings"] as readonly Partial<LayerBinding>[] : [];
    const bindingReferences = explicitBindings.map((binding) => binding.element).filter((reference): reference is string => typeof reference === "string");
    const all = references.length > 0 ? references : bindingReferences;

    if (all.length === 0) {
      throw new ParameterDeclarationError('element is required: the id of a shape inside the layer svg, a list of ids, or "self"');
    }

    return [...new Set(all)].map((reference) => LayerElementLocator.locate(request, reference));
  }

  private static constraints(input: { readonly kind: ParameterKind; readonly target: string; readonly record: Record<string, unknown>; readonly value: unknown }): ParameterConstraints | undefined
  {
    const { kind, target, record, value } = input;
    const nested = ParameterDeclarationExpander.record(record["constraints"]);

    if (kind === "enum") {
      const options = record["options"] ?? nested["options"];

      if (!Array.isArray(options) || options.length === 0 || !options.every((option) => typeof option === "string")) {
        throw new ParameterDeclarationError(`enum parameters need options, e.g. ["butt", "round", "square"] for ${target}`);
      }

      return { options };
    }

    if (kind !== "number" || typeof value !== "number") {
      return undefined;
    }

    return ParameterRangeDeriver.derive(target, value, {
      min: ParameterDeclarationExpander.optionalNumber(record["min"] ?? nested["min"]),
      max: ParameterDeclarationExpander.optionalNumber(record["max"] ?? nested["max"]),
      step: ParameterDeclarationExpander.optionalNumber(record["step"] ?? nested["step"]),
    });
  }

  private static assertDistinct(parameter: ParameterDef, accepted: readonly ParameterDef[]): void
  {
    const targets = new Set(parameter.bindings.map((binding) => ParameterDeclarationExpander.bindingKey(binding)));
    const twin = accepted.find((other) => other.bindings.some((binding) => targets.has(ParameterDeclarationExpander.bindingKey(binding))));

    if (twin === undefined) {
      return;
    }

    const binding = parameter.bindings[0];
    const what = binding?.attribute ?? binding?.property ?? binding?.rule ?? "value";
    const element = binding?.element ?? "";

    throw new ParameterDeclarationError(`it changes the same ${what} of '${element}' as '${twin.id}'; bind it to a different attribute (e.g. stroke for outlines) or drop it`);
  }

  private static bindingKey(binding: LayerBinding): string
  {
    return `${binding.element}|${binding.kind}|${binding.attribute ?? binding.property ?? binding.rule ?? ""}`;
  }

  private static assertValid(parameter: ParameterDef, request: ParameterExpansionRequest): void
  {
    const definitionIssues = ParameterDefinitionValidator.definitionIssues(parameter);

    if (definitionIssues.length > 0) {
      throw new ParameterDeclarationError(definitionIssues.map((issue) => `${issue.location}: ${issue.message}`).join("; "));
    }

    try {
      ParameterBindingValidator.validateBindings(request.layerId, [parameter], { root: request.root, trailing: "" });
    } catch (error) {
      if (!(error instanceof ParameterValidationError)) {
        throw error;
      }

      throw new ParameterDeclarationError(error.issues.map((issue) => issue.message).join("; "));
    }
  }

  private static optionalNumber(value: unknown): number | undefined
  {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }

    return undefined;
  }

  private static record(value: unknown): Record<string, unknown>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
  }
}
