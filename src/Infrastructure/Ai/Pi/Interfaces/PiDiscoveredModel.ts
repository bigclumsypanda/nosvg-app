export interface PiDiscoveredModel
{
  readonly id: string;
  readonly name: string | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly owner: string | null;
}
