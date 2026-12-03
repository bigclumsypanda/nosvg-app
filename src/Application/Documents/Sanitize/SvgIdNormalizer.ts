import { MAX_DUPLICATE_ID_SUFFIX } from "../Config/SvgIdRepair";
import type { NormalizeContext } from "../Interfaces/NormalizeContext";
import type { SvgIdNormalizeInput } from "../Interfaces/SvgIdNormalizeInput";
import { SvgIdValidator } from "./SvgIdValidator";

// A duplicate data-nosvg-id is fatal: renaming one would silently detach a layer from its manifest record.
export class SvgIdNormalizer
{
  static managed(input: SvgIdNormalizeInput): string | undefined
  {
    const { value, location, elementName, errors, context } = input;

    if (!SvgIdValidator.isValidManagedId(value)) {
      errors.push({ location, message: `invalid managed id '${value}'` });

      return undefined;
    }

    const existing = context.managedIds.get(value);

    if (existing !== undefined) {
      errors.push({ location, message: `duplicate managed id '${value}' (also used on ${existing})` });

      return undefined;
    }

    context.managedIds.set(value, `<${elementName}>`);

    return value;
  }

  static plain(input: SvgIdNormalizeInput): [string, string] | undefined
  {
    const { value, location, elementName, warnings, errors, context } = input;

    if (!SvgIdValidator.isValidId(value)) {
      warnings.push({ code: "attribute.removed", message: `removed ${location}: invalid id` });

      return undefined;
    }

    const existing = context.ids.get(value);

    if (existing === undefined) {
      context.ids.set(value, `<${elementName}>`);

      return ["id", value];
    }

    const renamed = SvgIdNormalizer.nextFreeId(value, context);

    if (renamed === undefined) {
      errors.push({ location, message: `duplicate id '${value}' (also used on ${existing}) could not be renamed` });

      return undefined;
    }

    warnings.push({
      code: "attribute.renamed",
      message: `renamed duplicate id '${value}' on <${elementName}> to '${renamed}' (also used on ${existing})`,
    });

    context.ids.set(renamed, `<${elementName}>`);

    return ["id", renamed];
  }

  private static nextFreeId(base: string, context: NormalizeContext): string | undefined
  {
    for (let suffix = 2; suffix <= MAX_DUPLICATE_ID_SUFFIX; suffix++) {
      const candidate = `${base}-${suffix}`;
      const taken = context.ids.has(candidate) || context.reserved.has(candidate);

      if (!taken && SvgIdValidator.isValidId(candidate)) {
        return candidate;
      }
    }

    return undefined;
  }
}
