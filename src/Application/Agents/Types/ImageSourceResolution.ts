import type { PlaceableImageSource } from "./PlaceableImageSource";

export type ImageSourceResolution = { readonly ok: true; readonly sourceKey: string; readonly name: string; readonly source: PlaceableImageSource } | { readonly ok: false; readonly error: string };
