export interface LayerSummary
{
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly tags: readonly string[];
  readonly locked: boolean;
  readonly visible: boolean;
  readonly managedChildCount: number;
  readonly primitiveCount: number;
  readonly parameterCount: number;
}
