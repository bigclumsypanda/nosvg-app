import { FixedAdvanceTextMeasurer } from "./FixedAdvanceTextMeasurer";

export class SyllableTextMeasurer extends FixedAdvanceTextMeasurer
{
  private readonly dictionary: ReadonlyMap<string, string>;

  constructor(dictionary: Readonly<Record<string, string>>)
  {
    super();
    this.dictionary = new Map(Object.entries(dictionary));
  }

  syllables(word: string): readonly string[]
  {
    return (this.dictionary.get(word) ?? word).split("|");
  }
}
