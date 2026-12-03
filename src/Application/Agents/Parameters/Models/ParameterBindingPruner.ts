import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export class ParameterBindingPruner
{
  static prune(
    layer: SvgElement,
    parameters: readonly ParameterDef[],
  ): { readonly parameters: readonly ParameterDef[]; readonly removed: readonly string[]; readonly trimmed: readonly string[] } | null
  {
    const tree = { root: layer, trailing: "" };
    const kept: ParameterDef[] = [];
    const removed: string[] = [];
    const trimmed: string[] = [];

    for (const parameter of parameters) {
      const bindings = parameter.bindings.filter((binding) => ParameterBindingValidator.resolveTarget(tree, binding.element) !== undefined);

      if (bindings.length === 0) {
        removed.push(parameter.name);
        continue;
      }

      if (bindings.length < parameter.bindings.length) {
        trimmed.push(parameter.name);
      }

      kept.push(bindings.length === parameter.bindings.length ? parameter : { ...parameter, bindings });
    }

    return removed.length === 0 && trimmed.length === 0 ? null : { parameters: kept, removed, trimmed };
  }

  static warnings(pruned: { readonly removed: readonly string[]; readonly trimmed: readonly string[] }): readonly { readonly code: string; readonly message: string }[]
  {
    const names = (list: readonly string[]): string => list.map((name) => `'${name}'`).join(", ");

    return [
      ...(pruned.removed.length === 0 ? [] : [{ code: "parameters_removed", message: `removed parameter(s) ${names(pruned.removed)}: every shape they controlled is gone` }]),
      ...(pruned.trimmed.length === 0 ? [] : [{ code: "parameters_trimmed", message: `parameter(s) ${names(pruned.trimmed)} no longer control the removed shapes` }]),
    ];
  }
}
