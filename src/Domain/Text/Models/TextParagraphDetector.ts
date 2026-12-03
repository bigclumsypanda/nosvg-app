import { TEXT_PARAGRAPH_DETECTION } from "../Config/TextParagraphDetectionConfig";
import type { TextBlock } from "../Interfaces/TextBlock";
import type { TextBreakCandidate } from "../Interfaces/TextBreakCandidate";
import { TextBlockContent } from "./TextBlockContent";
import type { TextLineWrapper } from "./TextLineWrapper";

export class TextParagraphDetector
{
  static paragraphs(block: TextBlock, width: number, wrapper: TextLineWrapper): readonly string[]
  {
    const paragraphs: string[] = [];
    let current: string | null = null;
    let previousLine = "";
    let previousBaseline: number | null = null;

    for (const line of block.lines) {
      const text = TextBlockContent.clean(line.text);
      const rows = previousBaseline === null || block.lineHeight <= 0 ? 1 : Math.round((line.baseline - previousBaseline) / block.lineHeight);
      const endsParagraph = rows > 1 || TextParagraphDetector.endsParagraph({ line: previousLine, next: text, width, wrapper });

      previousLine = text;
      previousBaseline = line.baseline;

      if (current !== null && !endsParagraph) {
        current = TextParagraphDetector.join(current, text);
        continue;
      }

      if (current !== null) {
        paragraphs.push(current, ...Array.from({ length: Math.max(0, rows - 1) }, () => ""));
      }

      current = text;
    }

    paragraphs.push(current ?? "");

    return paragraphs;
  }

  private static endsParagraph(input: TextBreakCandidate): boolean
  {
    const { line, next, width, wrapper } = input;
    const firstWord = next.split(" ")[0] ?? "";
    const nextWordFits = firstWord.length > 0 && wrapper.measure(`${line} ${firstWord}`) <= width;
    const closesSentence = TEXT_PARAGRAPH_DETECTION.sentenceEnd.test(line);
    const stopsShort = wrapper.measure(line) < width * TEXT_PARAGRAPH_DETECTION.shortLineRatio;

    return nextWordFits && (closesSentence || stopsShort);
  }

  private static join(paragraph: string, line: string): string
  {
    const hyphenated = TEXT_PARAGRAPH_DETECTION.wrapHyphen.test(paragraph) && TEXT_PARAGRAPH_DETECTION.lowercaseStart.test(line);

    return hyphenated ? `${paragraph.slice(0, -1)}${line}` : `${paragraph} ${line}`;
  }
}
