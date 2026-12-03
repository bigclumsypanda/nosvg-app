export class SvgImportError extends Error
{
  readonly warnings: readonly string[];

  constructor(message: string, warnings: readonly string[] = [])
  {
    super(message);
    this.name = "SvgImportError";
    this.warnings = warnings;
  }
}
