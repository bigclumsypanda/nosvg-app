export interface ProjectAutosaveDependencies
{
  currentRevision(): number;
  persistedRevision(): number;
  canonicalPath(): string | null;
  // Advance persistedRevision only to the captured revision, never further, or later edits are marked clean.
  saveRevision(revision: number): Promise<void>;
  onSettled?(): void;
}
