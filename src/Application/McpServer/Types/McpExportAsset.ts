export type McpExportAsset = { readonly kind: "svg"; readonly svg: string; readonly byteLength: number } | {
  readonly kind: "png";
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly clampedFrom: string | null;
};
