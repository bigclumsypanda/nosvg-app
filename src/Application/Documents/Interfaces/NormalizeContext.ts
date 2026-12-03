export interface NormalizeContext
{
  readonly ids: Map<string, string>;
  readonly managedIds: Map<string, string>;
  readonly reserved: ReadonlySet<string>;
}
