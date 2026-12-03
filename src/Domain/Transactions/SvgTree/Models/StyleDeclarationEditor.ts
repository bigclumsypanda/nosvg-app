export class StyleDeclarationEditor
{
  static read(style: string | undefined, property: string): string | undefined
  {
    for (const declaration of (style ?? "").split(";")) {
      const separator = declaration.indexOf(":");

      if (separator <= 0) {
        continue;
      }

      if (declaration.slice(0, separator).trim() === property) {
        return declaration.slice(separator + 1).trim();
      }
    }

    return undefined;
  }

  static remove(current: string | undefined, property: string): string | undefined
  {
    const kept = (current ?? "").split(";").filter((declaration) => {
      const separator = declaration.indexOf(":");

      return separator > 0 && declaration.slice(0, separator).trim() !== property;
    });

    return kept.length === 0 ? undefined : kept.map((declaration) => declaration.trim()).join(";");
  }

  static update(current: string | undefined, property: string, value: string): string
  {
    const declarations: string[] = [];
    let replaced = false;

    for (const declaration of (current ?? "").split(";")) {
      const separator = declaration.indexOf(":");

      if (separator <= 0) {
        continue;
      }

      const name = declaration.slice(0, separator).trim();
      const existingValue = declaration.slice(separator + 1).trim();

      if (name.length === 0 || existingValue.length === 0) {
        continue;
      }

      if (name === property) {
        declarations.push(`${name}:${value}`);
        replaced = true;
      } else {
        declarations.push(`${name}:${existingValue}`);
      }
    }

    if (!replaced) {
      declarations.push(`${property}:${value}`);
    }

    return declarations.join(";");
  }
}
