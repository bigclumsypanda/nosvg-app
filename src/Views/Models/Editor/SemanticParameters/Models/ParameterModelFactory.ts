import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { BrokenParameterBinding } from "@/Domain/Parameters/Interfaces/BrokenParameterBinding";
import { BindingApplication } from "@/Domain/Parameters/Models/BindingApplication";
import type { ParameterValueInspection } from "@/Domain/Parameters/Types/ParameterValueInspection";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import { MIXED_PARAMETER_VALUE } from "../Config/MixedParameterValue";
import type { ParameterModel } from "../Types/ParameterModel";
import type { ParameterSource } from "../Types/ParameterSource";

export class ParameterModelFactory
{
  static build(
    layers: Readonly<
      Record<string, { readonly params?: readonly ParameterDef[]; readonly locked?: boolean }>
    >,
    artwork: SvgTree,
    roots: readonly SemanticNode[],
    diagnostics: readonly BrokenParameterBinding[],
  ): readonly ParameterModel[]
  {
    const sourcesByLayer = roots.map((root) => ({
      layerId: root.id,
      locked: root.locked,
      parameters: layers[root.id]?.params ?? [],
    }));

    const candidateIds = sourcesByLayer[0]?.parameters.map((parameter) => parameter.id) ?? [];

    return candidateIds.flatMap((id) => {
      const sources = sourcesByLayer.map((layer) => ({
        layerId: layer.layerId,
        parameter: layer.parameters.find((parameter) => parameter.id === id),
      }));

      if (sources.some((source) => source.parameter === undefined)) {
        return [];
      }

      const completeSources = sources as readonly ParameterSource[];
      const primary = completeSources[0];

      if (primary === undefined) {
        return [];
      }

      if (
        completeSources.some((source) => !ParameterModelFactory.compatibleSchema(primary.parameter, source.parameter))
      ) {
        return [];
      }

      const inspections = completeSources.map((source) => BindingApplication.inspect(artwork, source.layerId, source.parameter));
      const error = inspections.find((inspection) => ParameterModelFactory.isInvalidInspection(inspection))?.message ?? null;
      const values = inspections.flatMap((inspection) => ParameterModelFactory.inspectionValues(inspection));
      const broken = completeSources.some((source) => diagnostics.some((diagnostic) => diagnostic.layerId === source.layerId && diagnostic.parameterId === id));

      return [
        {
          id,
          parameter: primary.parameter,
          sources: completeSources,
          value: values[0] ?? BindingApplication.currentValue(primary.parameter) ?? MIXED_PARAMETER_VALUE,
          mixed: error === null
            && (inspections.some((inspection) => inspection.status === "mixed")
              || values.some((value) => !Object.is(value, values[0]))),
          invalid: error !== null,
          broken,
          error,
          locked: sourcesByLayer.some((layer) => layer.locked),
          key: `${roots.map((root) => root.id).join("|")}:${id}:${ParameterModelFactory.schemaKey(primary.parameter)}`,
        },
      ];
    });
  }

  private static compatibleSchema(left: ParameterDef, right: ParameterDef): boolean
  {
    return ParameterModelFactory.schemaKey(left) === ParameterModelFactory.schemaKey(right);
  }

  private static schemaKey(parameter: ParameterDef): string
  {
    const constraints = parameter.constraints;

    return JSON.stringify({
      schemaVersion: parameter.schemaVersion ?? 1,
      kind: parameter.kind,
      min: constraints?.min,
      max: constraints?.max,
      step: constraints?.step,
      clamp: constraints?.clamp,
      options: constraints?.options ?? null,
    });
  }

  private static isInvalidInspection(inspection: ParameterValueInspection): inspection is Extract<ParameterValueInspection, { readonly status: "invalid" }>
  {
    return inspection.status === "invalid";
  }

  private static inspectionValues(inspection: ParameterValueInspection): readonly unknown[]
  {
    if (inspection.status === "valid") {
      return [inspection.value];
    }

    if (inspection.status === "mixed") {
      return inspection.values;
    }

    return [];
  }
}
