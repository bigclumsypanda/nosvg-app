export interface SvgImportSummary
{
  readonly sourceName: string;
  readonly materialChanges: boolean;
  readonly warnings: readonly string[];
  readonly managedLayerCount: number;
  readonly coarseGrouping: boolean;
  readonly previewReady: boolean;
}
