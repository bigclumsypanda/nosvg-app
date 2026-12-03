import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { EDIT_KEY_ATTRIBUTE } from "../Config/EditingConfig";
import type { EditIdAllocator } from "./EditIdAllocator";
import { EditTree } from "./EditTree";

export class EditCloner
{
  static clone(node: SvgElement, input: { readonly ids: EditIdAllocator; readonly nextKey: () => string }): SvgElement
  {
    const renames = new Map<string, string>();
    const renamed = EditCloner.renameIds(node, input.ids, renames);

    return EditTree.annotate(EditCloner.rewriteReferences(renamed, renames), input.nextKey);
  }

  private static renameIds(node: SvgElement, ids: EditIdAllocator, renames: Map<string, string>): SvgElement
  {
    const attrs = node.attrs
      .filter(([name]) => name !== EDIT_KEY_ATTRIBUTE && name !== DATA_NOSVG_ID)
      .map(([name, value]): readonly [string, string] => {
        if (name !== "id") {
          return [name, value];
        }

        const fresh = ids.allocate(value);
        renames.set(value, fresh);

        return [name, fresh];
      });

    return { ...node, attrs, children: node.children.map((child) => (child.kind === "element" ? EditCloner.renameIds(child, ids, renames) : child)) };
  }

  private static rewriteReferences(node: SvgElement, renames: ReadonlyMap<string, string>): SvgElement
  {
    if (renames.size === 0) {
      return node;
    }

    const attrs = node.attrs.map(([name, value]): readonly [string, string] => [name, EditCloner.rewriteValue(value, renames)]);

    return { ...node, attrs, children: node.children.map((child): SvgNode => (child.kind === "element" ? EditCloner.rewriteReferences(child, renames) : child)) };
  }

  private static rewriteValue(value: string, renames: ReadonlyMap<string, string>): string
  {
    let rewritten = value;

    for (const [from, to] of renames) {
      rewritten = rewritten.split(`url(#${from})`).join(`url(#${to})`);

      if (rewritten === `#${from}`) {
        rewritten = `#${to}`;
      }
    }

    return rewritten;
  }
}
