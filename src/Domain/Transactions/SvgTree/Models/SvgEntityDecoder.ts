export class SvgEntityDecoder
{
  static decode(value: string): string
  {
    return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (match, entity: string) => {
      switch (entity) {
        case "amp":
          return "&";

        case "lt":
          return "<";

        case "gt":
          return ">";

        case "quot":
          return '"';

        case "apos":
          return "'";

        default: {
          if (entity.startsWith("#x")) {
            const code = Number.parseInt(entity.slice(2), 16);

            return Number.isFinite(code) ? String.fromCodePoint(code) : match;
          }

          const code = Number.parseInt(entity.slice(1), 10);

          return Number.isFinite(code) ? String.fromCodePoint(code) : match;
        }
      }
    });
  }
}
