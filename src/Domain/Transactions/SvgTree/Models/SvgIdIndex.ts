import { DATA_NOSVG_ID } from "../Config/SvgLimits";
import type { SvgElement } from "../Interfaces/SvgElement";
import type { SvgElementMatch } from "../Interfaces/SvgElementMatch";
import type { SvgTree } from "../Interfaces/SvgTree";
import { SvgNavigation } from "./SvgNavigation";

export class SvgIdIndex
{
  private readonly managed = new Map<string, SvgElementMatch>();
  private readonly plain = new Map<string, SvgElementMatch>();

  private constructor(tree: SvgTree)
  {
    this.visit(tree.root, []);
  }

  static of(tree: SvgTree): SvgIdIndex
  {
    return new SvgIdIndex(tree);
  }

  byManagedId(id: string): SvgElementMatch | undefined
  {
    return this.managed.get(id);
  }

  resolve(id: string): SvgElementMatch | undefined
  {
    return this.managed.get(id) ?? this.plain.get(id);
  }

  private visit(element: SvgElement, path: number[]): void
  {
    this.record(this.managed, SvgNavigation.getAttribute(element, DATA_NOSVG_ID), element, path);
    this.record(this.plain, SvgNavigation.getAttribute(element, "id"), element, path);

    for (let index = 0; index < element.children.length; index++) {
      const child = element.children[index];

      if (child?.kind !== "element") {
        continue;
      }

      path.push(index);
      this.visit(child, path);
      path.pop();
    }
  }

  private record(target: Map<string, SvgElementMatch>, id: string | undefined, node: SvgElement, path: readonly number[]): void
  {
    if (id === undefined || target.has(id)) {
      return;
    }

    target.set(id, { node, path: [...path] });
  }
}
