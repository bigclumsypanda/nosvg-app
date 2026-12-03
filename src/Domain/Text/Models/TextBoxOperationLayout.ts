import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { TextLayoutDocument } from "../Interfaces/TextLayoutDocument";
import type { TextMeasurer } from "../Interfaces/TextMeasurer";
import { TextBlockLayout } from "./TextBlockLayout";
import { TextBoxReflowPlanner } from "./TextBoxReflowPlanner";

export class TextBoxOperationLayout
{
  static apply(operations: readonly DocumentOperation[], state: TextLayoutDocument, measurer: TextMeasurer): readonly DocumentOperation[]
  {
    const reflowed = operations.map((operation) => TextBoxOperationLayout.reflowOperation(operation, measurer));

    return [...reflowed, ...TextBoxReflowPlanner.followUps(state, reflowed, measurer)];
  }

  private static reflowOperation(operation: DocumentOperation, measurer: TextMeasurer): DocumentOperation
  {
    if (operation.type !== "add_subtree" && operation.type !== "replace_subtree") {
      return operation;
    }

    return { ...operation, subtreeXml: TextBoxOperationLayout.reflowFragment(operation.subtreeXml, measurer) };
  }

  private static reflowFragment(xml: string, measurer: TextMeasurer): string
  {
    if (!xml.includes("data-nosvg-text-width")) {
      return xml;
    }

    const root = SvgTreeParser.parseFragment(xml);

    if (root.kind !== "element") {
      return xml;
    }

    return SvgSerializer.toXml(TextBoxOperationLayout.reflowElement([root], measurer));
  }

  private static reflowElement(chain: readonly SvgElement[], measurer: TextMeasurer): SvgElement
  {
    const element = chain.at(-1) as SvgElement;

    if (element.name === "text") {
      return TextBlockLayout.reflow(chain, measurer) ?? element;
    }

    const children = element.children.map((child) => child.kind === "element" ? TextBoxOperationLayout.reflowElement([...chain, child], measurer) : child);

    return { ...element, children };
  }
}
