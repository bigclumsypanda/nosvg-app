import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { PARAMETER_ID_PATTERN } from "../Config/ParameterAttributeSets";
import { PARAMETER_ATTRIBUTES, PARAMETER_STYLE_PROPERTIES, PARAMETER_TRANSFORM_COMPONENTS } from "../Config/ParameterSchema";
import type { ParameterIssue } from "../Interfaces/ParameterIssue";
import { ParameterIssueFactory } from "./ParameterIssueFactory";
import { ParameterValuePolicy } from "./ParameterValuePolicy";

export class ParameterDefinitionShapeRules
{
  static constraintIssues(parameter: ParameterDef): ParameterIssue[]
  {
    const constraints = parameter.constraints;

    if (constraints === undefined) {
      return [];
    }

    const issues: ParameterIssue[] = [];
    const { min, max, step, options } = constraints;

    if (min !== undefined && !Number.isFinite(min)) {
      issues.push(ParameterIssueFactory.create("constraints.min", "min must be finite"));
    }

    if (max !== undefined && !Number.isFinite(max)) {
      issues.push(ParameterIssueFactory.create("constraints.max", "max must be finite"));
    }

    if (min !== undefined && max !== undefined && min > max) {
      issues.push(ParameterIssueFactory.create("constraints", "min must not exceed max"));
    }

    if (step !== undefined && (!Number.isFinite(step) || step <= 0)) {
      issues.push(ParameterIssueFactory.create("constraints.step", "step must be a positive finite number"));
    }

    if (options !== undefined) {
      if (options.length === 0) {
        issues.push(ParameterIssueFactory.create("constraints.options", "options must not be empty"));
      }

      if (new Set(options).size !== options.length) {
        issues.push(ParameterIssueFactory.create("constraints.options", "options must be unique"));
      }

      if (options.some((option) => !ParameterDefinitionShapeRules.isSafeToken(option))) {
        issues.push(ParameterIssueFactory.create("constraints.options", "options contain an unsafe value"));
      }
    }

    // Legacy enums without options cannot be migrated: their allowed values cannot be inferred from SVG.
    if (parameter.kind === "enum" && options === undefined) {
      issues.push(ParameterIssueFactory.create("constraints.options", "enum parameters require options"));
    }

    if (parameter.kind !== "enum" && options !== undefined) {
      issues.push(ParameterIssueFactory.create("constraints.options", "options are only valid for enum parameters"));
    }

    if (
      !ParameterValuePolicy.isNumericKind(parameter.kind)
      && (min !== undefined || max !== undefined || step !== undefined)
    ) {
      issues.push(ParameterIssueFactory.create("constraints", "min, max and step are only valid for numeric parameters"));
    }

    if (constraints.clamp !== undefined && !ParameterValuePolicy.isNumericKind(parameter.kind)) {
      issues.push(ParameterIssueFactory.create("constraints.clamp", "clamp is only valid for numeric parameters"));
    }

    return issues;
  }

  static bindingShapeIssues(parameter: ParameterDef, binding: LayerBinding, location: string): ParameterIssue[]
  {
    const issues: ParameterIssue[] = [];

    if (!PARAMETER_ID_PATTERN.test(binding.element)) {
      issues.push({
        location: `${location}.element`,
        code: "unsafe_binding",
        message: "binding element must be one stable id, not a CSS selector",
      });
    }

    if (binding.kind === "attribute") {
      if (binding.attribute === undefined || !PARAMETER_ATTRIBUTES.has(binding.attribute)) {
        issues.push({
          location: `${location}.attribute`,
          code: "unsafe_binding",
          message: "attribute is not in the parameter allowlist",
        });
      }

      if (binding.property !== undefined || binding.rule !== undefined) {
        issues.push(ParameterIssueFactory.create(location, "attribute bindings accept only an attribute", "invalid_binding"));
      }
    } else if (binding.kind === "style") {
      if (binding.property === undefined || !PARAMETER_STYLE_PROPERTIES.has(binding.property)) {
        issues.push({
          location: `${location}.property`,
          code: "unsafe_binding",
          message: "style property is not in the parameter allowlist",
        });
      }

      if (binding.attribute !== undefined || binding.rule !== undefined) {
        issues.push(ParameterIssueFactory.create(location, "style bindings accept only a property", "invalid_binding"));
      }
    } else if (binding.kind === "transform") {
      if (binding.rule === undefined || !PARAMETER_TRANSFORM_COMPONENTS.has(binding.rule)) {
        issues.push({
          location: `${location}.rule`,
          code: "unsafe_binding",
          message: "transform rule is not in the supported component allowlist",
        });
      }

      if (binding.attribute !== undefined || binding.property !== undefined) {
        issues.push(ParameterIssueFactory.create(location, "transform bindings accept only a supported rule", "invalid_binding"));
      }
    } else {
      if (
        binding.attribute !== undefined
        || binding.property !== undefined
        || binding.rule !== undefined
      ) {
        issues.push(ParameterIssueFactory.create(location, "text bindings accept only an element id", "invalid_binding"));
      }
    }

    if (parameter.kind === "text" && binding.kind !== "text") {
      issues.push(ParameterIssueFactory.create(location, "text parameters require text bindings", "invalid_binding"));
    }

    if (parameter.kind !== "text" && binding.kind === "text") {
      issues.push(ParameterIssueFactory.create(location, "text bindings require a text parameter", "invalid_binding"));
    }

    return issues;
  }

  private static isSafeToken(value: string): boolean
  {
    return (
      value.length <= 128 && !/[<>"'`;{}]/.test(value) && !/url\s*\(|javascript\s*:/i.test(value)
    );
  }
}
