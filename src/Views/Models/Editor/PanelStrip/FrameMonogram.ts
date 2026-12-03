export class FrameMonogram
{
  private static readonly separators = /[\s\-–—_./]+/u;

  static of(name: string): string
  {
    const words = name.trim().split(FrameMonogram.separators).filter((word) => word.length > 0);
    const [first, second] = words;

    if (first === undefined) {
      return "?";
    }

    if (second === undefined) {
      const letters = Array.from(first);

      return (letters[0] ?? "").toUpperCase() + (letters[1] ?? "");
    }

    return (Array.from(first)[0] ?? "").toUpperCase() + (Array.from(second)[0] ?? "").toUpperCase();
  }
}
