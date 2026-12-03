export interface HomeProjectPreview
{
  readonly documentId: string;
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly transparent: boolean;
}
