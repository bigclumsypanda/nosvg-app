import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { ParameterValidationError } from "@/Domain/Parameters/Models/ParameterValidationError";
import { ParameterValueCoercion } from "@/Domain/Parameters/Models/ParameterValueCoercion";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { OperationError } from "./OperationError";

export class ParameterOperationErrors
{
  static coerceValue(parameter: ParameterDef, rawValue: unknown, operation: DocumentOperation): unknown
  {
    try {
      return ParameterValueCoercion.coerce(parameter, rawValue);
    } catch (error) {
      throw ParameterOperationErrors.fromError(error, operation, `parameter '${parameter.id}' value is invalid`);
    }
  }

  static fromError(error: unknown, operation: DocumentOperation, fallback: string): OperationError
  {
    if (error instanceof OperationError) {
      return error;
    }

    if (error instanceof ParameterValidationError) {
      return new OperationError(error.message, operation, error.issues);
    }

    return new OperationError(fallback, operation);
  }
}
