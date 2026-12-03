import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { TextRun } from "../Interfaces/TextRun";
import { TextBlockContent } from "./TextBlockContent";
import { TextBlockReader } from "./TextBlockReader";
import { TextFontResolver } from "./TextFontResolver";
import { TextPresentation } from "./TextPresentation";

export class TextRunLocator
{
  static within(artwork: SvgTree, layerId: string): readonly TextRun[]
  {
    return TextRunLocator.chainsWithin(artwork, layerId).map((chain, index) => TextRunLocator.read(chain, index));
  }

  static ownedBy(artwork: SvgTree, layerId: string): readonly TextRun[]
  {
    const resolved = SvgNavigation.resolveTarget(artwork, layerId);

    if (resolved === undefined) {
      return [];
    }

    const depth = resolved.path.length;

    return TextRunLocator.chainsWithin(artwork, layerId)
      .map((chain, index) => ({ chain, index }))
      .filter(({ chain }) => !chain.slice(depth + 1).some((element) => SvgNavigation.getAttribute(element, DATA_NOSVG_ID) !== undefined))
      .map(({ chain, index }) => TextRunLocator.read(chain, index));
  }

  static inElement(element: SvgElement): readonly TextRun[]
  {
    return TextRunLocator.chainsIn([element]).map((chain, index) => TextRunLocator.read(chain, index));
  }

  static chainsWithin(artwork: SvgTree, layerId: string): readonly (readonly SvgElement[])[]
  {
    const resolved = SvgNavigation.resolveTarget(artwork, layerId);

    if (resolved === undefined) {
      return [];
    }

    return TextRunLocator.chainsIn(TextRunLocator.chainAt(artwork, resolved.path));
  }

  static chainsIn(chain: readonly SvgElement[]): readonly (readonly SvgElement[])[]
  {
    const chains: (readonly SvgElement[])[] = [];
    TextRunLocator.collect(chain, chains);

    return chains;
  }

  static chainAt(artwork: SvgTree, path: readonly number[]): readonly SvgElement[]
  {
    const chain: SvgElement[] = [artwork.root];

    for (let depth = 1; depth <= path.length; depth += 1) {
      const node = SvgNavigation.nodeAt(artwork, path.slice(0, depth));

      if (SvgNavigation.isElement(node)) {
        chain.push(node);
      }
    }

    return chain;
  }

  private static collect(chain: readonly SvgElement[], chains: (readonly SvgElement[])[]): void
  {
    const element = chain.at(-1);

    if (element === undefined) {
      return;
    }

    if (element.name === "text") {
      chains.push(chain);

      return;
    }

    for (const child of element.children) {
      if (child.kind === "element") {
        TextRunLocator.collect([...chain, child], chains);
      }
    }
  }

  private static read(chain: readonly SvgElement[], index: number): TextRun
  {
    const element = chain.at(-1) as SvgElement;
    const font = TextFontResolver.resolve(chain);

    return {
      id: SvgNavigation.getAttribute(element, "id"),
      index,
      content: TextBlockContent.textOf(TextBlockReader.read(chain, font.size)),
      fontFamily: TextPresentation.own(element, "font-family"),
      fontSize: TextPresentation.own(element, "font-size"),
      fontWeight: TextPresentation.own(element, "font-weight"),
      fill: TextPresentation.own(element, "fill"),
      align: TextBlockReader.align(chain),
      width: TextBlockReader.width(element) ?? undefined,
    };
  }
}
