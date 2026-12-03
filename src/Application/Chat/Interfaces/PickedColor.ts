export interface PickedColor
{
  readonly x: number;
  readonly y: number;
  readonly hex: string | null;
  readonly alpha?: number;
  readonly mark?: number;
}
