import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { ParameterDefinitionValidator } from "./ParameterDefinitionValidator";
import { ParameterIssueFactory } from "./ParameterIssueFactory";
import { ParameterValidationError } from "./ParameterValidationError";
import { ParameterValuePolicy } from "./ParameterValuePolicy";

export class ParameterValueCoercion
{
  static coerce(parameter: ParameterDef, rawValue: unknown): unknown
  {
    ParameterDefinitionValidator.validateDefinition(parameter);

    return ParameterValueCoercion.coerceValidated(parameter, rawValue);
  }

  static coerceValidated(parameter: ParameterDef, rawValue: unknown): unknown
  {
    const value = ParameterValuePolicy.coerceValue(parameter.kind, rawValue);
    ParameterValuePolicy.assertValueType(parameter.kind, value);

    if (parameter.kind === "enum") {
      const options = parameter.constraints?.options ?? [];

      if (!options.includes(value as string)) {
        throw new ParameterValidationError("parameter value is invalid", [
          ParameterIssueFactory.create("value", "value must be one of the declared enum options", "invalid_value"),
        ]);
      }
    }

    return ParameterValuePolicy.applyNumericConstraints(parameter, value);
  }
}
