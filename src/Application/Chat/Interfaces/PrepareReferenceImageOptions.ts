import type { ReferenceImageDecoder } from "./ReferenceImageDecoder";
import type { ReferenceImageLimits } from "./ReferenceImageLimits";

export interface PrepareReferenceImageOptions
{
  readonly decoder?: ReferenceImageDecoder;
  readonly limits?: ReferenceImageLimits;
}
