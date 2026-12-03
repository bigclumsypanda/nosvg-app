export class ByteSizeLabel
{
  private static readonly UNITS = ["B", "KB", "MB", "GB"] as const;

  static format(bytes: number): string
  {
    let value = Math.max(0, bytes);
    let unit = 0;

    while (value >= 1024 && unit < ByteSizeLabel.UNITS.length - 1) {
      value /= 1024;
      unit += 1;
    }

    const digits = unit === 0 || value >= 10 ? 0 : 1;

    return `${value.toFixed(digits)} ${ByteSizeLabel.UNITS[unit] ?? "B"}`;
  }
}
