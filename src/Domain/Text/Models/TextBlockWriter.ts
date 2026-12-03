import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { TEXT_BLOCK_REWRITTEN_ATTRIBUTES } from "../Config/TextBlockWriterConfig";
import { TEXT_BOX_ATTRIBUTES, TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import type { TextBlock } from "../Interfaces/TextBlock";
import type { TextLine } from "../Interfaces/TextLine";
import type { TextLineContext } from "../Interfaces/TextLineContext";
import type { TextLineWrapper } from "./TextLineWrapper";
import { TextPresentation } from "./TextPresentation";

export class TextBlockWriter
{
  static write(element: SvgElement, block: TextBlock, wrapper: TextLineWrapper): SvgElement
  {
    const attrs = TextBlockWriter.attributes(element, block);
    const ids = new Set<string>();
    const [only] = block.lines;

    if (only !== undefined && block.lines.length === 1 && block.width === null) {
      return { ...element, attrs, children: TextBlockWriter.content(only, ids) };
    }

    const children = block.lines.map((line, index) => TextBlockWriter.lineElement({ block, line, next: block.lines[index + 1], wrapper }, ids));

    return { ...element, attrs, children };
  }

  private static attributes(element: SvgElement, block: TextBlock): readonly (readonly [string, string])[]
  {
    const kept = element.attrs.filter(([name]) => !TEXT_BLOCK_REWRITTEN_ATTRIBUTES.has(name));
    const placed: SvgElement["attrs"] = [...kept, ["x", TextBlockWriter.format(block.anchorX)], ["y", TextBlockWriter.format(block.firstBaseline)]];

    const written = [...TextPresentation.assign(placed, "text-anchor", block.align === "justify" ? "start" : block.align)];

    if (block.width !== null) {
      written.push([TEXT_BOX_ATTRIBUTES.width, TextBlockWriter.format(block.width)]);
    }

    if (block.align === "justify" && block.width !== null) {
      written.push([TEXT_BOX_ATTRIBUTES.align, "justify"]);
    }

    return written;
  }

  private static lineElement(input: TextLineContext, ids: Set<string>): SvgElement
  {
    const { block, line } = input;
    const attrs: (readonly [string, string])[] = [["x", TextBlockWriter.format(block.anchorX)], ["y", TextBlockWriter.format(line.baseline)]];
    const spacing = TextBlockWriter.justifySpacing(input);

    if (spacing !== null) {
      attrs.push(["word-spacing", TextBlockWriter.format(spacing)]);
    }

    if (line.wrapped) {
      attrs.push([TEXT_BOX_ATTRIBUTES.wrapped, "true"]);
    }

    if (line.hyphenated) {
      attrs.push([TEXT_BOX_ATTRIBUTES.hyphen, "true"]);
    }

    return { kind: "element", name: "tspan", attrs, children: TextBlockWriter.content(line, ids) };
  }

  private static content(line: TextLine, ids: Set<string>): SvgElement["children"]
  {
    if (line.spans === undefined) {
      return [{ kind: "text", data: line.text }];
    }

    return line.spans.map((span) => {
      if (span.attrs.length === 0) {
        return { kind: "text", data: span.text };
      }

      const attrs = span.attrs.filter(([name, value]) => name !== "id" || !ids.has(value));

      for (const [name, value] of attrs) {
        if (name === "id") {
          ids.add(value);
        }
      }

      return { kind: "element", name: "tspan", attrs, children: [{ kind: "text", data: span.text }] };
    });
  }

  private static justifySpacing(input: TextLineContext): number | null
  {
    const { block, line, next, wrapper } = input;
    const isParagraphEnd = next === undefined || !next.wrapped;

    if (block.align !== "justify" || block.width === null || isParagraphEnd) {
      return null;
    }

    const gaps = line.text.split(" ").length - 1;
    const slack = block.width - wrapper.measure(line.text);

    if (gaps === 0 || slack <= 0) {
      return null;
    }

    return slack / gaps;
  }

  private static format(value: number): string
  {
    return String(Number(value.toFixed(TEXT_BOX_DEFAULTS.precision)));
  }
}
