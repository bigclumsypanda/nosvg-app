export interface ReferenceEntries
{
  readonly referencesIndex: string | null;
  readonly referenceImages: Readonly<Record<string, Uint8Array>>;
}
