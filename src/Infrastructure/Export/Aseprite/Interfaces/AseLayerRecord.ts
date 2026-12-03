export interface AseLayerRecord
{
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly group: boolean;
  readonly level: number;
  readonly cel: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly bytes: Uint8Array;
  } | null;
}
