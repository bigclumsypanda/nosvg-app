import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { BindingApplication } from "@/Domain/Parameters/Models/BindingApplication";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

export class LayerEditParameterSync
{
  static reconcile(artwork: SvgTree, layerId: string, parameters: readonly ParameterDef[]): { readonly parameters: readonly ParameterDef[]; readonly removed: readonly string[] } | null
  {
    const kept: ParameterDef[] = [];
    const removed: string[] = [];
    let changed = false;

    for (const parameter of parameters) {
      const bindings = parameter.bindings.filter((binding) => LayerEditParameterSync.resolves(artwork, binding));

      if (bindings.length === 0) {
        removed.push(parameter.name);
        changed = true;
        continue;
      }

      const trimmed = bindings.length === parameter.bindings.length ? parameter : { ...parameter, bindings };
      const synced = LayerEditParameterSync.withArtworkValue(artwork, layerId, trimmed);
      changed ||= synced !== parameter;
      kept.push(synced);
    }

    return changed ? { parameters: kept, removed } : null;
  }

  private static resolves(artwork: SvgTree, binding: LayerBinding): boolean
  {
    return ParameterBindingValidator.resolveTarget(artwork, binding.element) !== undefined;
  }

  private static withArtworkValue(artwork: SvgTree, layerId: string, parameter: ParameterDef): ParameterDef
  {
    const inspection = BindingApplication.inspect(artwork, layerId, parameter);

    if (inspection.status !== "valid" || Object.is(inspection.value, BindingApplication.currentValue(parameter))) {
      return parameter;
    }

    return { ...parameter, current: inspection.value };
  }
}
