import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { OperationApplier } from "@/Domain/Transactions/Operations/Models/OperationApplier";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import { TEXT_BOX_ATTRIBUTES, TEXT_BOX_REFLOW_ATTRIBUTES } from "../Config/TextBoxConfig";
import type { TextBoxLocation } from "../Interfaces/TextBoxLocation";
import type { TextBoxReflowInput } from "../Interfaces/TextBoxReflowInput";
import type { TextLayoutDocument } from "../Interfaces/TextLayoutDocument";
import type { TextMeasurer } from "../Interfaces/TextMeasurer";
import { TextBlockContent } from "./TextBlockContent";
import { TextBlockLayout } from "./TextBlockLayout";
import { TextBlockReader } from "./TextBlockReader";
import { TextFontResolver } from "./TextFontResolver";
import { TextPresentation } from "./TextPresentation";
import { TextRunLocator } from "./TextRunLocator";

export class TextBoxReflowPlanner
{
  static followUps(state: TextLayoutDocument, operations: readonly DocumentOperation[], measurer: TextMeasurer): readonly DocumentOperation[]
  {
    const texts = TextBoxReflowPlanner.textsIn(state.artwork);

    if (texts.length === 0) {
      return [];
    }

    let after: SvgTree;

    try {
      after = OperationApplier.applyAll({ revision: 0, preview: null, references: {}, ...state }, operations).artwork;
    } catch {
      return [];
    }

    const rewritten = TextBoxReflowPlanner.rewrittenIds(operations);
    const followUps: DocumentOperation[] = [];

    for (const box of texts) {
      const operation = rewritten.has(box.id) ? null : TextBoxReflowPlanner.reflow({ before: state.artwork, after, box, measurer });

      if (operation !== null) {
        followUps.push(operation);
      }
    }

    return followUps;
  }

  private static reflow(input: TextBoxReflowInput): DocumentOperation | null
  {
    const target = SvgNavigation.findBySvgId(input.after, input.box.id);

    if (target === undefined || target.node.name !== "text") {
      return null;
    }

    const beforeChain = TextRunLocator.chainAt(input.before, input.box.path);
    const afterChain = TextRunLocator.chainAt(input.after, target.path);
    const beforeText = beforeChain.at(-1) as SvgElement;
    const realigned = TextBoxReflowPlanner.realigned(beforeChain, afterChain);
    const isBox = TextBlockReader.width(target.node) !== null;

    if (!isBox && !realigned) {
      return null;
    }

    const content = TextBoxReflowPlanner.content(afterChain);
    const contentChanged = content !== TextBoxReflowPlanner.content(beforeChain);

    if (!realigned && !contentChanged && TextBoxReflowPlanner.inputs(beforeChain) === TextBoxReflowPlanner.inputs(afterChain)) {
      return null;
    }

    const attrs = realigned ? TextBoxReflowPlanner.withAlignmentOf(target.node.attrs, beforeChain) : target.node.attrs;
    const edited: SvgElement = { ...target.node, attrs, children: beforeText.children };

    const laid = TextBlockLayout.relayout({
      chain: [...afterChain.slice(0, -1), edited],
      previousFont: TextFontResolver.resolve(beforeChain),
      edit: { ...(contentChanged ? { content } : {}), ...(realigned ? { align: TextBlockReader.align(afterChain) } : {}) },
      measurer: input.measurer,
    });

    return laid === null ? null : { type: "replace_subtree", targetId: input.box.id, subtreeXml: SvgSerializer.toXml(laid) };
  }

  private static realigned(before: readonly SvgElement[], after: readonly SvgElement[]): boolean
  {
    const xBefore = SvgNavigation.getAttribute(before.at(-1) as SvgElement, "x");
    const xAfter = SvgNavigation.getAttribute(after.at(-1) as SvgElement, "x");

    return xBefore === xAfter && TextBlockReader.align(before) !== TextBlockReader.align(after);
  }

  private static withAlignmentOf(attrs: SvgElement["attrs"], beforeChain: readonly SvgElement[]): SvgElement["attrs"]
  {
    const before = beforeChain.at(-1) as SvgElement;
    const align = TextBlockReader.align(beforeChain);
    const anchored = TextPresentation.assign(attrs, "text-anchor", align === "justify" ? "start" : align);

    return TextPresentation.assign(anchored, TEXT_BOX_ATTRIBUTES.align, SvgNavigation.getAttribute(before, TEXT_BOX_ATTRIBUTES.align) ?? null);
  }

  private static inputs(chain: readonly SvgElement[]): string
  {
    const text = chain.at(-1) as SvgElement;
    const own = TEXT_BOX_REFLOW_ATTRIBUTES.map((name) => SvgNavigation.getAttribute(text, name) ?? null);

    return JSON.stringify([TextFontResolver.resolve(chain), own]);
  }

  private static content(chain: readonly SvgElement[]): string
  {
    return TextBlockContent.textOf(TextBlockReader.read(chain, TextFontResolver.resolve(chain).size));
  }

  private static textsIn(artwork: SvgTree): readonly TextBoxLocation[]
  {
    const texts: TextBoxLocation[] = [];

    const visit = (element: SvgElement, path: ChildPath): void => {
      if (element.name === "text") {
        const id = SvgNavigation.getAttribute(element, "id");

        if (id !== undefined) {
          texts.push({ id, path });
        }

        return;
      }

      for (const [index, child] of element.children.entries()) {
        if (child.kind === "element") {
          visit(child, [...path, index]);
        }
      }
    };

    visit(artwork.root, []);

    return texts;
  }

  private static rewrittenIds(operations: readonly DocumentOperation[]): ReadonlySet<string>
  {
    const ids = new Set<string>();

    for (const operation of operations) {
      if (operation.type !== "add_subtree" && operation.type !== "replace_subtree") {
        continue;
      }

      if (operation.type === "replace_subtree") {
        ids.add(operation.targetId);
      }

      try {
        for (const id of ElementIdCollector.collectElementIds(SvgTreeParser.parseFragment(operation.subtreeXml))) {
          ids.add(id);
        }
      } catch {
      }
    }

    return ids;
  }
}
