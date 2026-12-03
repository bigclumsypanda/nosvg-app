import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { StyleDeclarationEditor } from "@/Domain/Transactions/SvgTree/Models/StyleDeclarationEditor";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class TextPresentation
{
  static own(element: SvgElement, property: string): string | undefined
  {
    const value = StyleDeclarationEditor.read(SvgNavigation.getAttribute(element, "style"), property) ?? SvgNavigation.getAttribute(element, property);

    return value === "inherit" ? undefined : value;
  }

  static inherited(chain: readonly SvgElement[], property: string): string | undefined
  {
    for (let index = chain.length - 1; index >= 0; index -= 1) {
      const element = chain[index];
      const value = element === undefined ? undefined : TextPresentation.own(element, property);

      if (value !== undefined) {
        return value;
      }
    }

    return undefined;
  }

  static assign(attrs: SvgElement["attrs"], property: string, value: string | null): SvgElement["attrs"]
  {
    const style = attrs.find(([name]) => name === "style")?.[1];

    if (StyleDeclarationEditor.read(style, property) === undefined) {
      return TextPresentation.withAttribute(attrs, property, value);
    }

    const restyled = value === null ? StyleDeclarationEditor.remove(style, property) : StyleDeclarationEditor.update(style, property, value);
    const withStyle = TextPresentation.withAttribute(attrs, "style", restyled ?? null);

    return value === null ? TextPresentation.withAttribute(withStyle, property, null) : withStyle;
  }

  private static withAttribute(attrs: SvgElement["attrs"], property: string, value: string | null): SvgElement["attrs"]
  {
    if (value === null) {
      return attrs.filter(([name]) => name !== property);
    }

    const present = attrs.some(([name]) => name === property);

    return present ? attrs.map(([name, current]) => [name, name === property ? value : current] as const) : [...attrs, [property, value]];
  }
}
