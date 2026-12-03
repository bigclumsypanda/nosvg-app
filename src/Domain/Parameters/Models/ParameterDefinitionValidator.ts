import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { PARAMETER_ID_PATTERN } from "../Config/ParameterAttributeSets";
import { PARAMETER_SCHEMA_VERSION } from "../Config/ParameterSchema";
import type { ParameterIssue } from "../Interfaces/ParameterIssue";
import { ParameterDefinitionShapeRules } from "./ParameterDefinitionShapeRules";
import { ParameterValidationError } from "./ParameterValidationError";
import { ParameterValuePolicy } from "./ParameterValuePolicy";

export class ParameterDefinitionValidator
{
  static validateValue(parameter: Pick<ParameterDef, "id" | "kind" | "constraints">, value: unknown): void
  {
    const issues = ParameterDefinitionValidator.valueIssues(parameter, value, "value");

    if (issues.length > 0) {
      throw new ParameterValidationError(`parameter '${parameter.id}' value is invalid`, issues);
    }
  }

  static validateDefinition(parameter: ParameterDef): void
  {
    const issues = ParameterDefinitionValidator.definitionIssues(parameter);

    if (issues.length > 0) {
      throw new ParameterValidationError(`parameter '${parameter.id}' is invalid`, issues);
    }
  }

  static valueIssues(parameter: Pick<ParameterDef, "id" | "kind" | "constraints">, value: unknown, location: string): ParameterIssue[]
  {
    try {
      ParameterValuePolicy.assertValueType(parameter.kind, value);

      if (parameter.kind === "enum") {
        const options = parameter.constraints?.options ?? [];

        if (!options.includes(value as string)) {
          throw new Error("value must be one of the declared enum options");
        }
      }

      if (ParameterValuePolicy.isNumericKind(parameter.kind)) {
        ParameterValuePolicy.applyNumericConstraints(parameter, value);
      }

      return [];
    } catch (error) {
      return [
        {
          location,
          code: "invalid_value",
          message: error instanceof Error ? error.message : "value has the wrong type",
        },
      ];
    }
  }

  static definitionIssues(parameter: ParameterDef): ParameterIssue[]
  {
    const issues: ParameterIssue[] = [];

    if (
      parameter.schemaVersion !== undefined
      && parameter.schemaVersion !== PARAMETER_SCHEMA_VERSION
    ) {
      issues.push({
        location: "schemaVersion",
        code: "invalid_definition",
        message: `parameter schema version must be ${PARAMETER_SCHEMA_VERSION}`,
      });
    }

    if (!PARAMETER_ID_PATTERN.test(parameter.id)) {
      issues.push({
        location: "id",
        code: "invalid_definition",
        message: "parameter id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}",
      });
    }

    if (parameter.name.length < 1 || parameter.name.length > 128) {
      issues.push({
        location: "name",
        code: "invalid_definition",
        message: "parameter label must be 1..128 characters",
      });
    }

    if (parameter.default === undefined) {
      issues.push({
        location: "default",
        code: "invalid_definition",
        message: "parameter default is required",
      });
    } else {
      issues.push(...ParameterDefinitionValidator.valueIssues(parameter, parameter.default, "default"));
    }

    if (parameter.current !== undefined) {
      issues.push(...ParameterDefinitionValidator.valueIssues(parameter, parameter.current, "current"));
    }

    issues.push(...ParameterDefinitionShapeRules.constraintIssues(parameter));

    if ((parameter.bindings ?? []).length === 0) {
      issues.push({
        location: "bindings",
        code: "invalid_definition",
        message: "parameter requires at least one binding",
      });
    }

    for (const [index, binding] of (parameter.bindings ?? []).entries()) {
      issues.push(...ParameterDefinitionShapeRules.bindingShapeIssues(parameter, binding, `bindings[${index}]`));
    }

    return issues;
  }

  static validateDefinitions(manifest: NoSvgManifest): void
  {
    const issues: ParameterIssue[] = [];
    const parameterIds = new Set<string>();

    for (const [layerId, layer] of Object.entries(manifest.layers)) {
      for (const [index, parameter] of (layer.params ?? []).entries()) {
        const location = `layers['${layerId}'].params[${index}]`;

        for (const issueEntry of ParameterDefinitionValidator.definitionIssues(parameter)) {
          issues.push({ ...issueEntry, location: `${location}.${issueEntry.location}` });
        }

        if (parameterIds.has(parameter.id)) {
          issues.push({
            location: `${location}.id`,
            code: "invalid_definition",
            message: `duplicate parameter id '${parameter.id}'`,
          });
        }

        parameterIds.add(parameter.id);
      }
    }

    if (issues.length > 0) {
      throw new ParameterValidationError("document parameter definitions are invalid", issues);
    }
  }
}
