import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import type { TextBlock } from "../Interfaces/TextBlock";
import type { TextLayoutEdit } from "../Interfaces/TextLayoutEdit";
import type { TextLayoutRequest } from "../Interfaces/TextLayoutRequest";
import type { TextParagraphSource } from "../Interfaces/TextParagraphSource";
import type { TextAlign } from "../Types/TextAlign";
import { TextBlockContent } from "./TextBlockContent";
import { TextBlockReader } from "./TextBlockReader";
import { TextBlockWriter } from "./TextBlockWriter";
import { TextFontResolver } from "./TextFontResolver";
import { TextInlineStyles } from "./TextInlineStyles";
import { TextLineWrapper } from "./TextLineWrapper";
import { TextParagraphDetector } from "./TextParagraphDetector";
import { TextPresentation } from "./TextPresentation";

export class TextBlockLayout
{
  static relayout(request: TextLayoutRequest): SvgElement | null
  {
    const element = request.chain.at(-1);

    if (element?.name !== "text") {
      return null;
    }

    const font = TextFontResolver.resolve(request.chain);
    const previousFont = request.previousFont ?? font;
    const block = TextBlockReader.read(request.chain, previousFont.size);
    const previousWrapper = new TextLineWrapper(request.measurer, previousFont);
    const wrapper = new TextLineWrapper(request.measurer, font);

    const naturalWidth = Math.max(0, ...block.lines.map((line) => previousWrapper.measure(TextBlockContent.clean(line.text))));
    const width = TextBlockLayout.width(block, request.edit, naturalWidth);
    const align = TextBlockLayout.align(block, request.edit, width);
    const left = block.anchorX - TextBlockLayout.anchorOffset(block.align, block.width ?? naturalWidth);
    const lineHeight = block.lineHeight * (font.size / previousFont.size);

    const paragraphs = TextBlockLayout.paragraphs({ block, edit: request.edit, width, naturalWidth, wrapper: previousWrapper });
    const wrapped = wrapper.wrap(paragraphs, { width, hyphenate: align === "justify", firstBaseline: block.firstBaseline, lineHeight });
    const lines = TextInlineStyles.carry(block.lines, wrapped);
    const keepsAnchor = width === null && block.width === null && align === block.align;
    const anchorX = keepsAnchor ? block.anchorX : left + TextBlockLayout.anchorOffset(align, width ?? block.width ?? naturalWidth);

    return TextBlockWriter.write(element, { anchorX, firstBaseline: block.firstBaseline, lineHeight, width, align, lines }, wrapper);
  }

  static realignedAnchorX(chain: readonly SvgElement[], align: TextAlign, measurer: TextLayoutRequest["measurer"]): number | null
  {
    const element = chain.at(-1);

    if (element?.name !== "text" || TextBlockReader.width(element) !== null || TextBlockLayout.hasPositionedLines(element)) {
      return null;
    }

    const font = TextFontResolver.resolve(chain);
    const block = TextBlockReader.read(chain, font.size);
    const width = new TextLineWrapper(measurer, font).measure(TextBlockContent.clean(TextBlockContent.textOf(block)));
    const left = block.anchorX - TextBlockLayout.anchorOffset(block.align, width);

    return left + TextBlockLayout.anchorOffset(align, width);
  }

  static reflow(chain: readonly SvgElement[], measurer: TextLayoutRequest["measurer"]): SvgElement | null
  {
    const element = chain.at(-1);

    if (element === undefined || TextBlockReader.width(element) === null) {
      return null;
    }

    return TextBlockLayout.relayout({ chain, edit: {}, measurer });
  }

  private static width(block: TextBlock, edit: TextLayoutEdit, naturalWidth: number): number | null
  {
    if (edit.width !== undefined) {
      return edit.width;
    }

    if (block.width !== null) {
      return block.width;
    }

    if (edit.align === "justify" && naturalWidth > 0) {
      return TextBlockLayout.roundUp(naturalWidth);
    }

    return null;
  }

  private static align(block: TextBlock, edit: TextLayoutEdit, width: number | null): TextAlign
  {
    const requested = edit.align ?? block.align;

    return requested === "justify" && width === null ? "start" : requested;
  }

  private static paragraphs(input: TextParagraphSource): readonly string[]
  {
    const { block, edit, width, naturalWidth, wrapper } = input;

    if (edit.content !== undefined) {
      return TextBlockContent.paragraphsOf(edit.content);
    }

    if (block.width === null && width !== null) {
      return TextParagraphDetector.paragraphs(block, naturalWidth, wrapper);
    }

    return TextBlockContent.paragraphsOf(TextBlockContent.textOf(block));
  }

  private static roundUp(width: number): number
  {
    const scale = 10 ** TEXT_BOX_DEFAULTS.precision;

    return Math.ceil(width * scale) / scale;
  }

  private static hasPositionedLines(element: SvgElement): boolean
  {
    return element.children.some((child) => {
      const isTspan = child.kind === "element" && child.name === "tspan";

      return isTspan && (SvgNavigation.getAttribute(child, "x") !== undefined || TextPresentation.own(child, "text-anchor") !== undefined);
    });
  }

  private static anchorOffset(align: TextAlign, width: number): number
  {
    switch (align) {
      case "middle":
        return width / 2;

      case "end":
        return width;

      case "start":
      case "justify":
        return 0;
    }
  }
}
