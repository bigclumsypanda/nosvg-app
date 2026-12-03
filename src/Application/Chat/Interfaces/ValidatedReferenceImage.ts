import type { SupportedReferenceImageKind } from "../Types/SupportedReferenceImageKind";

export interface ValidatedReferenceImage
{
  readonly kind: SupportedReferenceImageKind;
  readonly mediaType: string;
}
