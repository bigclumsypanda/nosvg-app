import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DrawOrderItem } from "../Interfaces/DrawOrderItem";
import type { DrawOrderShell } from "../Interfaces/DrawOrderShell";

export class DrawOrderAssembler
{
  private readonly stack: DrawOrderShell[] = [];
  private readonly occurrences = new Map<string, number>();
  private readonly takenIds: Set<string>;
  private readonly derived = new Map<string, string>();
  private root: SvgElement | null = null;

  private constructor(takenIds: ReadonlySet<string>)
  {
    this.takenIds = new Set(takenIds);
  }

  static assemble(items: readonly DrawOrderItem[], takenIds: ReadonlySet<string>): { readonly root: SvgElement; readonly derived: ReadonlyMap<string, string> }
  {
    const assembler = new DrawOrderAssembler(takenIds);

    for (const item of items) {
      assembler.place(item);
    }

    assembler.closeTo(0);

    if (assembler.root === null) {
      throw new Error("draw order: nothing to assemble");
    }

    return { root: assembler.root, derived: assembler.derived };
  }

  private place(item: DrawOrderItem): void
  {
    let common = 0;

    while (common < this.stack.length && common < item.chain.length && this.stack[common]?.link.pathKey === item.chain[common]?.pathKey) {
      common += 1;
    }

    this.closeTo(common);

    for (const link of item.chain.slice(common)) {
      this.stack.push({ link, children: [] });
    }

    this.stack.at(-1)?.children.push(item.node);
  }

  private closeTo(depth: number): void
  {
    while (this.stack.length > depth) {
      const shell = this.stack.pop();

      if (shell === undefined) {
        return;
      }

      const element = this.shellElement(shell);
      const parent = this.stack.at(-1);

      if (parent === undefined) {
        this.root = element;
      } else {
        parent.children.push(element);
      }
    }
  }

  private shellElement(shell: DrawOrderShell): SvgElement
  {
    const occurrence = (this.occurrences.get(shell.link.pathKey) ?? 0) + 1;

    this.occurrences.set(shell.link.pathKey, occurrence);

    if (occurrence === 1) {
      return { ...shell.link.element, children: shell.children };
    }

    return { ...shell.link.element, attrs: this.shellAttributes(shell.link.element, occurrence), children: shell.children };
  }

  private shellAttributes(element: SvgElement, occurrence: number): readonly (readonly [string, string])[]
  {
    const attrs: (readonly [string, string])[] = [];

    for (const [name, value] of element.attrs) {
      if (name === "id") {
        continue;
      }

      if (name === DATA_NOSVG_ID) {
        attrs.push([name, this.deriveId(value, occurrence)]);
        continue;
      }

      attrs.push([name, value]);
    }

    return attrs;
  }

  private deriveId(sourceId: string, occurrence: number): string
  {
    const base = sourceId.slice(0, 56);
    let suffix = occurrence;
    let candidate = `${base}.${suffix}`;

    while (this.takenIds.has(candidate)) {
      suffix += 1;
      candidate = `${base}.${suffix}`;
    }

    this.takenIds.add(candidate);
    this.derived.set(candidate, sourceId);

    return candidate;
  }
}
