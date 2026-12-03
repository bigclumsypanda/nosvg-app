import { TEXT_BOX_DEFAULTS } from "../Config/TextBoxConfig";
import type { TextBlock } from "../Interfaces/TextBlock";

export class TextBlockContent
{
  static textOf(block: TextBlock): string
  {
    const isBox = block.width !== null;
    const [first, ...rest] = block.lines;
    let content = TextBlockContent.cleanLine(first?.text ?? "");
    let previous = first;

    for (const line of rest) {
      const text = TextBlockContent.cleanLine(line.text);
      const continues = isBox && line.wrapped;

      if (continues && previous?.hyphenated === true && content.endsWith(TEXT_BOX_DEFAULTS.hyphen)) {
        content = content.slice(0, -TEXT_BOX_DEFAULTS.hyphen.length) + text;
        previous = line;
        continue;
      }

      const breaks = continues ? " " : "\n".repeat(1 + TextBlockContent.blankLinesBetween(previous?.baseline ?? line.baseline, line.baseline, block.lineHeight));

      content += breaks + text;
      previous = line;
    }

    return content;
  }

  static paragraphsOf(content: string): readonly string[]
  {
    return content.replace(/\r\n?/g, "\n").split("\n").map((paragraph) => TextBlockContent.clean(paragraph));
  }

  static clean(text: string): string
  {
    return text.replace(/\s+/g, " ").trim();
  }

  private static cleanLine(text: string): string
  {
    return TextBlockContent.paragraphsOf(text.trim()).join("\n");
  }

  private static blankLinesBetween(previous: number, next: number, lineHeight: number): number
  {
    if (lineHeight <= 0) {
      return 0;
    }

    return Math.max(0, Math.round((next - previous) / lineHeight) - 1);
  }
}
