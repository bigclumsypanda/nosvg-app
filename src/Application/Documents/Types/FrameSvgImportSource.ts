import type { RasterImportImage } from "../Interfaces/RasterImportImage";

export type FrameSvgImportSource = { readonly kind: "content"; readonly content: string; readonly name: string } | { readonly kind: "path"; readonly path: string } | {
  readonly kind: "raster";
  readonly image: RasterImportImage;
  readonly name: string;
};
