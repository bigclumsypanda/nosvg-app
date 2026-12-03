import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";
import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgIdIndex } from "@/Domain/Transactions/SvgTree/Models/SvgIdIndex";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { BOOLEAN_ATTRIBUTE_NAMES, COLOR_ATTRIBUTE_NAMES, ENUM_ATTRIBUTE_NAMES, NUMERIC_ATTRIBUTE_NAMES, OPACITY_ATTRIBUTE_NAMES, TEXT_ELEMENTS } from "../Config/ParameterAttributeSets";
import type { BrokenParameterBinding } from "../Interfaces/BrokenParameterBinding";
import type { ParameterIssue } from "../Interfaces/ParameterIssue";
import { ParameterDefinitionValidator } from "./ParameterDefinitionValidator";
import { ParameterValidationError } from "./ParameterValidationError";

export class ParameterBindingValidator
{
  static resolveTarget(artwork: SvgTree, element: string): { node: SvgElement; path: readonly number[] } | undefined
  {
    return SvgNavigation.findByManagedId(artwork, element) ?? SvgNavigation.findBySvgId(artwork, element);
  }

  static findBrokenBindings(manifest: NoSvgManifest, artwork: SvgTree): readonly BrokenParameterBinding[]
  {
    const broken: BrokenParameterBinding[] = [];
    const hosts = ParameterBindingValidator.parameterHosts(manifest);

    if (hosts.length === 0) {
      return broken;
    }

    const index = SvgIdIndex.of(artwork);

    for (const [layerId, layer] of hosts) {
      const layerTarget = index.byManagedId(layerId);

      for (const parameter of layer.params ?? []) {
        for (const [bindingIndex, binding] of (parameter.bindings ?? []).entries()) {
          const target = index.resolve(binding.element);
          const location = `layers['${layerId}'].params['${parameter.id}'].bindings[${bindingIndex}]`;

          if (
            layerTarget === undefined
            || target === undefined
            || !SvgNavigation.isPathWithinOrEqual(layerTarget.path, target.path)
          ) {
            broken.push({
              location,
              code: "broken_binding",
              message: `binding target '${binding.element}' is missing or outside layer '${layerId}'`,
              layerId,
              parameterId: parameter.id,
              bindingIndex,
              element: binding.element,
            });
          }
        }
      }
    }

    return broken;
  }

  static validateBindings(layerId: string, parameters: readonly ParameterDef[], artwork: SvgTree, index: SvgIdIndex = SvgIdIndex.of(artwork)): void
  {
    const layer = index.byManagedId(layerId);

    if (layer === undefined) {
      throw new ParameterValidationError(`layer '${layerId}' is not a parameter host`, [
        {
          location: `layers['${layerId}']`,
          code: "broken_binding",
          message: `managed layer '${layerId}' is not present in artwork`,
        },
      ]);
    }

    const issues: ParameterIssue[] = [];
    const ids = new Set<string>();

    for (const [parameterIndex, parameter] of parameters.entries()) {
      const definitionLocation = `params[${parameterIndex}]`;

      for (const issueEntry of ParameterDefinitionValidator.definitionIssues(parameter)) {
        issues.push({ ...issueEntry, location: `${definitionLocation}.${issueEntry.location}` });
      }

      if (ids.has(parameter.id)) {
        issues.push({
          location: `${definitionLocation}.id`,
          code: "invalid_definition",
          message: `duplicate parameter id '${parameter.id}'`,
        });
      }

      ids.add(parameter.id);

      for (const [bindingIndex, binding] of (parameter.bindings ?? []).entries()) {
        const target = index.resolve(binding.element);

        if (target === undefined) {
          issues.push({
            location: `${definitionLocation}.bindings[${bindingIndex}].element`,
            code: "unsafe_binding",
            message: `parameter '${parameter.name}' binds '${binding.element}', which is not in layer '${layerId}' any more (the shape was removed or never had that id): `
              + "remove the parameter, or bind it to a shape the layer has",
          });
        } else if (!SvgNavigation.isPathWithinOrEqual(layer.path, target.path)) {
          issues.push({
            location: `${definitionLocation}.bindings[${bindingIndex}].element`,
            code: "unsafe_binding",
            message: `parameter '${parameter.name}': binding target '${binding.element}' must be inside layer '${layerId}': `
              + "put a stable plain id on a child shape of this layer's svg (the layer root id is "
              + "replaced by the minted layer id) and bind to that child id",
          });
        } else {
          issues.push(...ParameterBindingValidator.bindingTargetIssues(parameter, binding, target.node, definitionLocation, bindingIndex));
        }
      }
    }

    if (issues.length > 0) {
      throw new ParameterValidationError(`parameter bindings for '${layerId}' are invalid`, issues);
    }
  }

  static validateDocumentBindings(manifest: NoSvgManifest, artwork: SvgTree): void
  {
    ParameterDefinitionValidator.validateDefinitions(manifest);

    const hosts = ParameterBindingValidator.parameterHosts(manifest);

    if (hosts.length === 0) {
      return;
    }

    const index = SvgIdIndex.of(artwork);

    for (const [layerId, layer] of hosts) {
      ParameterBindingValidator.validateBindings(layerId, layer.params ?? [], artwork, index);
    }
  }

  static validatePresentHostBindings(manifest: NoSvgManifest, artwork: SvgTree): void
  {
    const hosts = ParameterBindingValidator.parameterHosts(manifest);

    if (hosts.length === 0) {
      return;
    }

    const index = SvgIdIndex.of(artwork);

    for (const [layerId, layer] of hosts) {
      if (index.byManagedId(layerId) !== undefined) {
        ParameterBindingValidator.validateBindings(layerId, layer.params ?? [], artwork, index);
      }
    }
  }

  private static parameterHosts(manifest: NoSvgManifest): readonly (readonly [string, LayerMetadata])[]
  {
    return Object.entries(manifest.layers).filter(([, layer]) => (layer.params ?? []).length > 0);
  }

  private static bindingTargetIssues(parameter: ParameterDef, binding: LayerBinding, target: SvgElement, location: string, bindingIndex: number): ParameterIssue[]
  {
    const issues: ParameterIssue[] = [];

    if (binding.kind === "text") {
      if (!TEXT_ELEMENTS.has(target.name)) {
        issues.push({
          location: `${location}.bindings[${bindingIndex}].element`,
          code: "invalid_binding",
          message: `text binding target must be a text element, got <${target.name}>`,
        });
      }

      return issues;
    }

    const property = binding.attribute ?? binding.property;

    if (property === undefined) {
      return issues;
    }

    if (binding.kind === "transform" && parameter.kind !== "number") {
      issues.push({
        location: `${location}.bindings[${bindingIndex}].rule`,
        code: "invalid_binding",
        message: "transform bindings require a number parameter",
      });
    }

    if (parameter.kind === "color" && !COLOR_ATTRIBUTE_NAMES.has(property)) {
      issues.push({
        location: `${location}.bindings[${bindingIndex}]`,
        code: "invalid_binding",
        message: "color parameters can only bind to fill, stroke, color, stop-color or flood-color",
      });
    }

    if (parameter.kind === "opacity" && !OPACITY_ATTRIBUTE_NAMES.has(property)) {
      issues.push({
        location: `${location}.bindings[${bindingIndex}]`,
        code: "invalid_binding",
        message: "opacity parameters can only bind to opacity, fill-opacity, stroke-opacity, stop-opacity or flood-opacity",
      });
    }

    if (parameter.kind === "boolean" && !BOOLEAN_ATTRIBUTE_NAMES.has(property)) {
      issues.push({
        location: `${location}.bindings[${bindingIndex}]`,
        code: "invalid_binding",
        message: "boolean parameters can only bind to display or visibility",
      });
    }

    if (parameter.kind === "enum" && !ENUM_ATTRIBUTE_NAMES.has(property)) {
      issues.push({
        location: `${location}.bindings[${bindingIndex}]`,
        code: "invalid_binding",
        message: "enum parameters can only bind to keyword attributes such as stroke-linecap, font-weight or text-anchor",
      });
    }

    if (parameter.kind === "number") {
      const numericViaAttribute = binding.kind === "attribute" && NUMERIC_ATTRIBUTE_NAMES.has(property);

      if (binding.kind !== "transform" && !numericViaAttribute) {
        issues.push({
          location: `${location}.bindings[${bindingIndex}]`,
          code: "invalid_binding",
          message: "number parameters require a numeric SVG attribute or transform",
        });
      }
    }

    return issues;
  }
}
