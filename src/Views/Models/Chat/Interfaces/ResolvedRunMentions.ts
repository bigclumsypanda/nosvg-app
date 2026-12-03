export interface ResolvedRunMentions
{
  readonly mentionedFrameIds: readonly string[];
  readonly mentionedLayers: readonly {
    readonly frameId: string;
    readonly layerId: string;
    readonly label: string;
  }[];
  readonly mentionedReferences: readonly {
    readonly id: string;
    readonly name: string;
    readonly description?: string;
  }[];
  readonly mentionedFiles: readonly {
    readonly id: string;
    readonly name: string;
    readonly kind: string;
  }[];
  readonly rejectedIds: readonly string[];
}
