import type { LayeredAssetKind } from "@/Application/Ports/Types/LayeredAssetKind";

export interface SaveLayeredAssetRequest
{
  readonly path: string;
  readonly kind: LayeredAssetKind;
  readonly bytes: Uint8Array;
}
