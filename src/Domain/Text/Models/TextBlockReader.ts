import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { TEXT_LINE_PLACEMENT_ATTRIBUTES } from "../Config/TextBlockWriterConfig";
import { TEXT_BOX_ATTRIBUTES, TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import type { TextBlock } from "../Interfaces/TextBlock";
import type { TextLine } from "../Interfaces/TextLine";
import type { TextSpan } from "../Interfaces/TextSpan";
import type { TextAlign } from "../Types/TextAlign";
import { TextPresentation } from "./TextPresentation";

export class TextBlockReader
{
  static read(chain: readonly SvgElement[], fontSize: number): TextBlock
  {
    const element = TextBlockReader.textOf(chain);
    const anchorX = TextBlockReader.number(SvgNavigation.getAttribute(element, "x")) ?? TextBlockReader.firstLineX(element) ?? 0;
    const firstBaseline = TextBlockReader.number(SvgNavigation.getAttribute(element, "y")) ?? 0;
    const lines = TextBlockReader.lines(element, firstBaseline);

    return {
      anchorX,
      firstBaseline: lines[0]?.baseline ?? firstBaseline,
      lineHeight: TextBlockReader.lineHeight(lines, fontSize),
      width: TextBlockReader.width(element),
      align: TextBlockReader.align(chain),
      lines,
    };
  }

  static align(chain: readonly SvgElement[]): TextAlign
  {
    const element = TextBlockReader.textOf(chain);

    if (SvgNavigation.getAttribute(element, TEXT_BOX_ATTRIBUTES.align) === "justify" && TextBlockReader.width(element) !== null) {
      return "justify";
    }

    const firstLine = element.children.find((child): child is SvgElement => child.kind === "element" && child.name === "tspan" && TextBlockReader.isLineStart(child));
    const anchor = (firstLine === undefined ? undefined : TextPresentation.own(firstLine, "text-anchor")) ?? TextPresentation.inherited(chain, "text-anchor");

    if (anchor === "middle" || anchor === "end") {
      return anchor;
    }

    return "start";
  }

  static width(element: SvgElement): number | null
  {
    const width = TextBlockReader.number(SvgNavigation.getAttribute(element, TEXT_BOX_ATTRIBUTES.width));

    return width !== null && width > 0 ? width : null;
  }

  static number(value: string | undefined): number | null
  {
    if (value === undefined) {
      return null;
    }

    const parsed = Number.parseFloat(value.trim().split(/[\s,]+/)[0] ?? "");

    return Number.isFinite(parsed) ? parsed : null;
  }

  private static lines(element: SvgElement, firstBaseline: number): readonly TextLine[]
  {
    const lines: TextLine[] = [];
    let spans: TextSpan[] = [];
    let baseline = firstBaseline;
    let wrapped = false;
    let hyphenated = false;
    let started = false;

    for (const child of element.children) {
      if (child.kind === "comment") {
        continue;
      }

      if (child.kind === "element" && child.name === "tspan" && TextBlockReader.isLineStart(child)) {
        if (started || TextBlockReader.joined(spans).trim().length > 0) {
          lines.push(TextBlockReader.line({ spans, baseline, wrapped, hyphenated }));
        }

        started = true;
        spans = TextBlockReader.spansOf(child, TextBlockReader.formatting(child));
        baseline = TextBlockReader.baselineOf(child, baseline);
        wrapped = SvgNavigation.getAttribute(child, TEXT_BOX_ATTRIBUTES.wrapped) === "true";
        hyphenated = SvgNavigation.getAttribute(child, TEXT_BOX_ATTRIBUTES.hyphen) === "true";
        continue;
      }

      spans.push(...TextBlockReader.spansIn(child, []));
    }

    lines.push(TextBlockReader.line({ spans, baseline, wrapped, hyphenated }));

    return lines;
  }

  private static line(input: { readonly spans: readonly TextSpan[]; readonly baseline: number; readonly wrapped: boolean; readonly hyphenated: boolean }): TextLine
  {
    const { spans, baseline, wrapped, hyphenated } = input;
    const text = TextBlockReader.joined(spans);
    const formatted = spans.some((span) => span.attrs.length > 0);

    return formatted ? { text, baseline, wrapped, hyphenated, spans } : { text, baseline, wrapped, hyphenated };
  }

  private static joined(spans: readonly TextSpan[]): string
  {
    return spans.map((span) => span.text).join("");
  }

  private static spansOf(element: SvgElement, attrs: SvgElement["attrs"]): TextSpan[]
  {
    return element.children.flatMap((child) => TextBlockReader.spansIn(child, attrs));
  }

  private static spansIn(child: SvgElement["children"][number], attrs: SvgElement["attrs"]): TextSpan[]
  {
    if (child.kind === "text") {
      return [{ text: child.data, attrs }];
    }

    if (child.kind !== "element") {
      return [];
    }

    return TextBlockReader.spansOf(child, TextBlockReader.merged(attrs, TextBlockReader.formatting(child)));
  }

  private static formatting(element: SvgElement): SvgElement["attrs"]
  {
    return element.attrs.filter(([name]) => !TEXT_LINE_PLACEMENT_ATTRIBUTES.has(name));
  }

  private static merged(outer: SvgElement["attrs"], inner: SvgElement["attrs"]): SvgElement["attrs"]
  {
    const names = new Set(inner.map(([name]) => name));

    return [...outer.filter(([name]) => !names.has(name)), ...inner];
  }

  private static textOf(chain: readonly SvgElement[]): SvgElement
  {
    const element = chain.at(-1);

    if (element === undefined) {
      throw new Error("A text chain ends with its <text> element");
    }

    return element;
  }

  private static firstLineX(element: SvgElement): number | null
  {
    const first = element.children.find((child): child is SvgElement => child.kind === "element" && child.name === "tspan" && SvgNavigation.getAttribute(child, "x") !== undefined);

    return first === undefined ? null : TextBlockReader.number(SvgNavigation.getAttribute(first, "x"));
  }

  private static isLineStart(tspan: SvgElement): boolean
  {
    const dy = TextBlockReader.number(SvgNavigation.getAttribute(tspan, "dy"));
    const positioned = SvgNavigation.getAttribute(tspan, "x") !== undefined || SvgNavigation.getAttribute(tspan, "y") !== undefined;

    return positioned || (dy !== null && dy !== 0);
  }

  private static baselineOf(tspan: SvgElement, previous: number): number
  {
    const y = TextBlockReader.number(SvgNavigation.getAttribute(tspan, "y"));
    const dy = TextBlockReader.number(SvgNavigation.getAttribute(tspan, "dy")) ?? 0;

    return (y ?? previous) + dy;
  }

  private static lineHeight(lines: readonly TextLine[], fontSize: number): number
  {
    let pitch = Number.POSITIVE_INFINITY;

    for (let index = 1; index < lines.length; index += 1) {
      const gap = (lines[index]?.baseline ?? 0) - (lines[index - 1]?.baseline ?? 0);

      if (gap > 0) {
        pitch = Math.min(pitch, gap);
      }
    }

    return Number.isFinite(pitch) ? pitch : fontSize * TEXT_BOX_DEFAULTS.lineHeightRatio;
  }
}
