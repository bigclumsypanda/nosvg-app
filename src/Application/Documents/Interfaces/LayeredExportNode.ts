export type LayeredExportNode = LayeredExportGroup | LayeredExportRasterLayer;

export interface LayeredExportGroup
{
  readonly kind: "group";
  readonly sourceLayerId: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly children: readonly LayeredExportNode[];
}

export interface LayeredExportRasterLayer
{
  readonly kind: "raster";
  readonly sourceLayerId: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly fragmentSvg: string;
  readonly empty: boolean;
  readonly fragmentIndex: number;
}
