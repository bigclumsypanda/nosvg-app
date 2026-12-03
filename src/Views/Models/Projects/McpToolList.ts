export class McpToolList
{
  static parse(value: string): readonly string[] | null
  {
    const names = value
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return names.length === 0 ? null : [...new Set(names)];
  }

  static format(names: readonly string[] | null | undefined): string
  {
    return names === null || names === undefined ? "" : names.join("\n");
  }
}
