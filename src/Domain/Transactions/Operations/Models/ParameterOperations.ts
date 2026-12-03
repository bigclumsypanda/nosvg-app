import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { PARAMETER_SCHEMA_VERSION } from "@/Domain/Parameters/Config/ParameterSchema";
import { BindingApplication } from "@/Domain/Parameters/Models/BindingApplication";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import { ParameterDefinitionValidator } from "@/Domain/Parameters/Models/ParameterDefinitionValidator";
import { ParameterIdScope } from "@/Domain/Parameters/Models/ParameterIdScope";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentStateMutations } from "./DocumentStateMutations";
import { LayerRecord } from "./LayerRecord";
import { OperationError } from "./OperationError";
import { ParameterOperationErrors } from "./ParameterOperationErrors";

export class ParameterOperations
{
  static applySetParameter(state: DocumentState, op: Extract<DocumentOperation, { type: "set_parameter" }>): DocumentState
  {
    const manifest = LayerRecord.ensure(state, op.layerId, op);
    const layer = manifest.layers[op.layerId];

    if (layer === undefined) {
      throw new OperationError(`set_parameter: layer '${op.layerId}' not found`, op);
    }

    const parameter = (layer.params ?? []).find((param) => param.id === op.parameterId);

    if (parameter === undefined) {
      throw new OperationError(`set_parameter: parameter '${op.parameterId}' not found on '${op.layerId}'`, op);
    }

    const value = ParameterOperationErrors.coerceValue(parameter, op.value, op);

    try {
      ParameterBindingValidator.validateBindings(op.layerId, [parameter], state.artwork);
    } catch (error) {
      throw ParameterOperationErrors.fromError(error, op, `set_parameter: bindings are invalid`);
    }

    let artwork: SvgTree;

    try {
      artwork = BindingApplication.applyValidated(state.artwork, op.layerId, parameter, value);
    } catch (error) {
      throw ParameterOperationErrors.fromError(error, op, "set_parameter: binding application failed");
    }

    const params = (layer.params ?? []).map((param) => param.id === op.parameterId ? { ...param, current: value } : param);

    return {
      ...DocumentStateMutations.withManifest(state, LayerRecord.update(manifest, op.layerId, op, (current) => ({ ...current, params }))),
      artwork,
    };
  }

  static applySetParameterDefinitions(state: DocumentState, op: Extract<DocumentOperation, { type: "set_parameter_definitions" }>): DocumentState
  {
    const manifest = LayerRecord.ensure(state, op.layerId, op);

    ParameterOperations.assertIdsUniqueAcrossManifest(manifest, op.layerId, op.parameters.map((parameter) => parameter.id), op);

    try {
      ParameterBindingValidator.validateBindings(op.layerId, op.parameters, state.artwork);
    } catch (error) {
      throw ParameterOperationErrors.fromError(error, op, "set_parameter_definitions: invalid parameter definitions");
    }

    const parameters = op.parameters.map((parameter) => ({
      ...parameter,
      schemaVersion: parameter.schemaVersion ?? PARAMETER_SCHEMA_VERSION,
      current: BindingApplication.currentValue(parameter),
    }));

    let artwork = state.artwork;

    try {
      for (const parameter of parameters) {
        artwork = BindingApplication.applyValidated(artwork, op.layerId, parameter, BindingApplication.currentValue(parameter));
      }
    } catch (error) {
      throw ParameterOperationErrors.fromError(error, op, "set_parameter_definitions: binding application failed");
    }

    return DocumentStateMutations.withManifest(
      { ...state, artwork },
      LayerRecord.update(manifest, op.layerId, op, (layer) => ({
        ...layer,
        params: parameters,
      })),
    );
  }

  static applyRemoveParameterDefinition(state: DocumentState, op: Extract<DocumentOperation, { type: "remove_parameter_definition" }>): DocumentState
  {
    const manifest = LayerRecord.ensure(state, op.layerId, op);
    const layer = manifest.layers[op.layerId];
    const params = layer?.params ?? [];

    if (!params.some((parameter) => parameter.id === op.parameterId)) {
      throw new OperationError(`remove_parameter_definition: parameter '${op.parameterId}' not found on '${op.layerId}'`, op);
    }

    return DocumentStateMutations.withManifest(
      state,
      LayerRecord.update(manifest, op.layerId, op, (current) => ({
        ...current,
        params: params.filter((parameter) => parameter.id !== op.parameterId),
      })),
    );
  }

  private static assertIdsUniqueAcrossManifest(manifest: NoSvgManifest, layerId: string, ids: readonly string[], op: DocumentOperation): void
  {
    const holders = ParameterIdScope.locateIds(manifest, layerId);
    const seen = new Set<string>();

    for (const id of ids) {
      const holder = holders.get(id);

      if (holder !== undefined) {
        const fresh = ParameterIdScope.uniqueId(id, layerId, new Set([...holders.keys(), ...seen]));

        throw new OperationError(
          `set_parameter_definitions: parameter id '${id}' on layer '${layerId}' is already used on layer '${holder}'. `
            + `Parameter ids must be unique across the whole frame — rename the new parameter (e.g. '${fresh}') before retrying.`,
          op,
        );
      }

      if (seen.has(id)) {
        throw new OperationError(
          `set_parameter_definitions: parameter id '${id}' on layer '${layerId}' is declared twice in one commit. `
            + `Parameter ids must be unique across the whole frame.`,
          op,
        );
      }

      seen.add(id);
    }
  }

  static validateValue(parameter: Pick<ParameterDef, "id" | "kind" | "constraints">, value: unknown, operation?: DocumentOperation): void
  {
    try {
      ParameterDefinitionValidator.validateValue(parameter, value);
    } catch (error) {
      if (operation !== undefined) {
        throw ParameterOperationErrors.fromError(error, operation, `parameter '${parameter.id}' value is invalid`);
      }

      throw error;
    }
  }
}
