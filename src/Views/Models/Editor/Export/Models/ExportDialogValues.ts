export class ExportDialogValues
{
  static toInput(value: number | undefined): string
  {
    return value === undefined ? "" : String(value);
  }

  static parseOptionalPositive(value: string): number | null
  {
    if (value.trim() === "") {
      return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  static linkedDimension(value: number): number
  {
    return Math.max(1, Math.floor(value + 0.5));
  }
}
