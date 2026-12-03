export class InspectorNumberFormat
{
  static format(value: number): string
  {
    const rounded = Number(value.toFixed(3));

    return Object.is(rounded, -0) ? "0" : String(rounded);
  }

  static parseFinite(value: string): number | null
  {
    if (value.trim() === "") {
      return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : null;
  }

  static parseOpacity(value: string): number | null
  {
    const parsed = InspectorNumberFormat.parseFinite(value);

    return parsed === null || parsed < 0 || parsed > 1 ? null : parsed;
  }
}
