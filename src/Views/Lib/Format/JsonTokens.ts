import { JSON_TOKEN_PATTERN } from "./Config/JsonTokenPattern";
import type { JsonTokenKind } from "./Types/JsonTokenKind";

export class JsonTokens
{
  static of(text: string): readonly { readonly text: string; readonly kind: JsonTokenKind }[]
  {
    return [...text.matchAll(JSON_TOKEN_PATTERN)].map((match) => ({ text: match[0], kind: JsonTokens.kind(match) }));
  }

  private static kind(match: RegExpMatchArray): JsonTokenKind
  {
    if (match[1] !== undefined) {
      return "key";
    }

    if (match[2] !== undefined) {
      return "string";
    }

    if (match[3] !== undefined) {
      return "literal";
    }

    return match[4] === undefined ? "space" : "punctuation";
  }
}
