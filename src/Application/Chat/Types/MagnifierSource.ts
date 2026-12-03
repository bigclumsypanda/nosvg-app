export type MagnifierSource = { readonly kind: "raster"; readonly bytes: Uint8Array; readonly mediaType: string } | { readonly kind: "svg"; readonly svg: string };
