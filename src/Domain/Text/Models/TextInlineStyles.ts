import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { TEXT_PLAIN_STYLE, TEXT_WHITESPACE_PATTERN } from "../Config/TextInlineStylesConfig";
import type { TextLine } from "../Interfaces/TextLine";
import type { TextSpan } from "../Interfaces/TextSpan";

export class TextInlineStyles
{
  static carry(previous: readonly TextLine[], lines: readonly TextLine[]): readonly TextLine[]
  {
    if (!previous.some((line) => line.spans !== undefined)) {
      return lines;
    }

    const source = previous.flatMap((line) => TextInlineStyles.visible(line));
    const target = lines.flatMap((line) => TextInlineStyles.visible(line).map((character) => character.text));
    const styles = TextInlineStyles.match(source, target);
    let offset = 0;

    return lines.map((line) => {
      const count = TextInlineStyles.visible(line).length;
      const styled = TextInlineStyles.withSpans(line, styles.slice(offset, offset + count));

      offset += count;

      return styled;
    });
  }

  private static visible(line: TextLine): readonly { readonly text: string; readonly attrs: SvgElement["attrs"] }[]
  {
    const spans: readonly TextSpan[] = line.spans ?? [{ text: line.text, attrs: TEXT_PLAIN_STYLE }];
    const characters = spans.flatMap((span) => [...span.text].map((text) => ({ text, attrs: span.attrs })));
    const lastVisible = TextInlineStyles.lastVisibleIndex(characters.map((character) => character.text));

    return characters.filter((character, index) => !TEXT_WHITESPACE_PATTERN.test(character.text) && !(line.hyphenated && index === lastVisible));
  }

  private static match(source: readonly { readonly text: string; readonly attrs: SvgElement["attrs"] }[], target: readonly string[]): readonly SvgElement["attrs"][]
  {
    const shortest = Math.min(source.length, target.length);
    let prefix = 0;

    while (prefix < shortest && source[prefix]?.text === target[prefix]) {
      prefix += 1;
    }

    let suffix = 0;

    while (suffix < shortest - prefix && source[source.length - 1 - suffix]?.text === target[target.length - 1 - suffix]) {
      suffix += 1;
    }

    const typed = prefix > 0 ? source[prefix - 1]?.attrs ?? TEXT_PLAIN_STYLE : TEXT_PLAIN_STYLE;

    return target.map((_, index) => {
      if (index < prefix) {
        return source[index]?.attrs ?? TEXT_PLAIN_STYLE;
      }

      if (index >= target.length - suffix) {
        return source[source.length - (target.length - index)]?.attrs ?? TEXT_PLAIN_STYLE;
      }

      return typed;
    });
  }

  private static withSpans(line: TextLine, styles: readonly SvgElement["attrs"][]): TextLine
  {
    const characters = [...line.text];
    const lastVisible = TextInlineStyles.lastVisibleIndex(characters);
    const perCharacter: (SvgElement["attrs"] | null)[] = [];
    let next = 0;

    for (const [index, character] of characters.entries()) {
      if (TEXT_WHITESPACE_PATTERN.test(character)) {
        perCharacter.push(null);
        continue;
      }

      const isAddedHyphen = line.hyphenated && index === lastVisible;

      perCharacter.push(isAddedHyphen ? styles[next - 1] ?? TEXT_PLAIN_STYLE : styles[next] ?? TEXT_PLAIN_STYLE);
      next += isAddedHyphen ? 0 : 1;
    }

    const spans = TextInlineStyles.group(characters, TextInlineStyles.fillSpaces(perCharacter));
    const { spans: _previous, ...plain } = line;

    return spans.some((span) => span.attrs.length > 0) ? { ...plain, spans } : plain;
  }

  private static fillSpaces(styles: readonly (SvgElement["attrs"] | null)[]): readonly SvgElement["attrs"][]
  {
    return styles.map((attrs, index) => {
      if (attrs !== null) {
        return attrs;
      }

      const before = styles.slice(0, index).filter((candidate) => candidate !== null).at(-1);
      const after = styles.slice(index + 1).find((candidate) => candidate !== null);
      const inside = before !== undefined && after !== undefined && after !== null && TextInlineStyles.key(before) === TextInlineStyles.key(after);

      return inside ? before : TEXT_PLAIN_STYLE;
    });
  }

  private static group(characters: readonly string[], styles: readonly SvgElement["attrs"][]): readonly TextSpan[]
  {
    const spans: { text: string; attrs: SvgElement["attrs"] }[] = [];

    for (const [index, character] of characters.entries()) {
      const attrs = styles[index] ?? TEXT_PLAIN_STYLE;
      const last = spans.at(-1);

      if (last !== undefined && TextInlineStyles.key(last.attrs) === TextInlineStyles.key(attrs)) {
        last.text += character;
        continue;
      }

      spans.push({ text: character, attrs });
    }

    return spans;
  }

  private static lastVisibleIndex(characters: readonly string[]): number
  {
    for (let index = characters.length - 1; index >= 0; index -= 1) {
      if (!TEXT_WHITESPACE_PATTERN.test(characters[index] ?? " ")) {
        return index;
      }
    }

    return -1;
  }

  private static key(attrs: SvgElement["attrs"]): string
  {
    return JSON.stringify(attrs);
  }
}
