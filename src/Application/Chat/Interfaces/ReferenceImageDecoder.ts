import type { SupportedReferenceImageKind } from "../Types/SupportedReferenceImageKind";
import type { ReferenceImageDerivatives } from "./ReferenceImageDerivatives";

export interface ReferenceImageDecoder
{
  decode(input: {
    readonly bytes: Uint8Array;
    readonly kind: SupportedReferenceImageKind;
    readonly mediaType: string;
  }): Promise<ReferenceImageDerivatives>;
}
